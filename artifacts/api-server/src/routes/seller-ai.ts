import { Router } from "express";
import { z } from "zod";
import { openai, generateImageBuffer } from "@workspace/integrations-openai-ai-server";
import { requireAuth, AuthRequest } from "../middlewares/auth";
import { Response } from "express";

const router = Router();

function requireSeller(req: AuthRequest, res: Response, next: any) {
  if (req.userRole !== "seller" && req.userRole !== "admin") {
    res.status(403).json({ message: "Chỉ seller hoặc admin được dùng AI tools" });
    return;
  }
  next();
}

// ── Per-user rate limiter (in-memory) ─────────────────────────────────────────
type Bucket = { count: number; resetAt: number };
const textLimits = new Map<string, Bucket>();
const imageLimits = new Map<string, Bucket>();
const TEXT_MAX_PER_MIN = 15;
const IMAGE_MAX_PER_MIN = 5;

function rateLimit(map: Map<string, Bucket>, max: number) {
  return (req: AuthRequest, res: Response, next: any) => {
    const id = String(req.userId ?? "anon");
    const now = Date.now();
    const b = map.get(id);
    if (!b || b.resetAt <= now) {
      map.set(id, { count: 1, resetAt: now + 60_000 });
      return next();
    }
    if (b.count >= max) {
      const wait = Math.ceil((b.resetAt - now) / 1000);
      res.status(429).json({ message: `Bạn đang gọi AI quá nhanh. Thử lại sau ${wait} giây.` });
      return;
    }
    b.count++;
    next();
  };
}

router.use(requireAuth, requireSeller);

const TEXT_MODEL = "gpt-5.4";
const IMAGE_MODEL_SIZE: "1024x1024" = "1024x1024";

async function generateText(system: string, user: string, maxTokens = 2048): Promise<string> {
  const completion = await openai.chat.completions.create({
    model: TEXT_MODEL,
    max_completion_tokens: maxTokens,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });
  return completion.choices[0]?.message?.content?.trim() ?? "";
}

function bufToDataUrl(buf: Buffer): string {
  return `data:image/png;base64,${buf.toString("base64")}`;
}

// Strict validation helper
function parse<T>(schema: z.ZodSchema<T>, body: unknown, res: Response): T | null {
  const r = schema.safeParse(body);
  if (!r.success) {
    const msg = r.error.issues[0]?.message ?? "Dữ liệu không hợp lệ";
    res.status(400).json({ message: msg });
    return null;
  }
  return r.data;
}

const STR_SHORT = z.string().trim().min(1).max(200);
const STR_MED = z.string().trim().max(500);
const STR_LONG = z.string().trim().max(1500);
const TONE = z.enum(["pro", "friendly", "genz"]).optional().default("pro");
const PLATFORM = z.enum(["tiktok", "facebook", "instagram"]).optional().default("tiktok");
const DURATION = z.enum(["15 phút", "30 phút", "60 phút", "120 phút"]).optional().default("30 phút");
const PRODUCT_STYLE = z.enum(["studio", "lifestyle", "beach", "holiday", "minimal"]).optional().default("studio");
const SCENE = z.enum(["home", "cafe", "office", "outdoor", "gym"]).optional().default("home");
const BANNER_THEME = z.enum(["flash", "luxury", "tet", "summer", "minimal"]).optional().default("flash");
const LOGO_STYLE = z.enum(["modern", "cute", "luxury", "vintage", "sport"]).optional().default("modern");

const textLimiter = rateLimit(textLimits, TEXT_MAX_PER_MIN);
const imageLimiter = rateLimit(imageLimits, IMAGE_MAX_PER_MIN);

// ============ TEXT TOOLS ============

const descSchema = z.object({
  productName: STR_SHORT,
  category: STR_SHORT.optional().default(""),
  features: STR_LONG.optional().default(""),
  tone: TONE,
}).strict();

router.post("/description", textLimiter, async (req: AuthRequest, res) => {
  const data = parse(descSchema, req.body, res); if (!data) return;
  const toneMap: Record<string, string> = {
    pro: "chuyên nghiệp, formal, tập trung lợi ích",
    friendly: "gần gũi, ấm áp, như bạn bè tư vấn",
    genz: "trẻ trung, dùng emoji, ngôn ngữ Gen Z, viral",
  };
  const system = `Bạn là copywriter chuyên viết mô tả sản phẩm cho Shopee/Lazada/TikTok Shop tiếng Việt. Tối ưu SEO, có cấu trúc, dùng emoji, có CTA cuối.`;
  const user = `Viết mô tả sản phẩm chi tiết (250-400 chữ) với phong cách ${toneMap[data.tone]}.

Tên sản phẩm: ${data.productName}
${data.category ? `Ngành hàng: ${data.category}` : ""}
${data.features ? `Tính năng / USP: ${data.features}` : ""}

Cấu trúc:
✨ Mở đầu hấp dẫn (1-2 câu)
🎯 Tính năng nổi bật (4-6 bullet với emoji)
💡 Lợi ích thực tế (3-4 bullet)
📦 Thông số / Cam kết
🛒 CTA chốt đơn

Viết tiếng Việt thuần, không lặp từ, sẵn sàng paste lên sàn.`;
  try {
    const text = await generateText(system, user);
    res.json({ text });
  } catch (err: any) {
    req.log?.error({ err }, "AI description error");
    res.status(500).json({ message: "Không thể tạo mô tả. Thử lại sau." });
  }
});

const titleSchema = z.object({
  currentTitle: STR_MED.min(1, "Thiếu tiêu đề hiện tại"),
  category: STR_SHORT.optional().default(""),
  keywords: STR_MED.optional().default(""),
}).strict();

router.post("/optimize-title", textLimiter, async (req: AuthRequest, res) => {
  const data = parse(titleSchema, req.body, res); if (!data) return;
  const system = `Bạn là chuyên gia SEO Shopee/Lazada. Tạo tiêu đề sản phẩm 80-120 ký tự, có từ khóa hot trước, brand giữa, attribute cuối. KHÔNG dùng emoji thừa, KHÔNG dùng dấu chấm than.`;
  const user = `Tiêu đề hiện tại: "${data.currentTitle}"
${data.category ? `Ngành hàng: ${data.category}` : ""}
${data.keywords ? `Từ khóa muốn target: ${data.keywords}` : ""}

Sinh ra 5 biến thể tiêu đề tối ưu SEO + CTR. Format:

1. [Tiêu đề biến thể 1]
   ✓ Lý do tốt: ...
   📏 ...ký tự

2. [Tiêu đề biến thể 2]
   ...

Cuối cùng đề xuất biến thể nào tốt nhất.`;
  try {
    const text = await generateText(system, user);
    res.json({ text });
  } catch (err: any) {
    req.log?.error({ err }, "AI title error");
    res.status(500).json({ message: "Không thể tối ưu tiêu đề." });
  }
});

const captionSchema = z.object({
  productName: STR_SHORT,
  platform: PLATFORM,
  goal: STR_MED.optional().default(""),
}).strict();

router.post("/caption", textLimiter, async (req: AuthRequest, res) => {
  const data = parse(captionSchema, req.body, res); if (!data) return;
  const platformMap: Record<string, string> = {
    tiktok: "TikTok (video ngắn 15-60s, hook 3 giây đầu siêu mạnh, viral)",
    facebook: "Facebook (post bán hàng, dài hơn, có storytelling)",
    instagram: "Instagram (caption thẩm mỹ, hashtag chiến lược)",
  };
  const system = `Bạn là content creator chuyên về MMO Việt Nam. Viết caption viral, kích thích cảm xúc, có CTA mạnh.`;
  const user = `Viết caption ${platformMap[data.platform]}.

Sản phẩm: ${data.productName}
Mục tiêu: ${data.goal || "tăng đơn hàng, tăng tương tác"}

Format:
🎣 HOOK (1 câu mạnh kéo người xem đứng lại)
📖 BODY (3-5 dòng kể câu chuyện / lợi ích / FOMO)
🛒 CTA (rõ ràng, đặt link/giỏ hàng)
🏷️ HASHTAGS (10 hashtag trending tiếng Việt + tiếng Anh hỗn hợp)`;
  try {
    const text = await generateText(system, user);
    res.json({ text });
  } catch (err: any) {
    req.log?.error({ err }, "AI caption error");
    res.status(500).json({ message: "Không thể tạo caption." });
  }
});

const livestreamSchema = z.object({
  productName: STR_SHORT,
  duration: DURATION,
  voucher: STR_MED.optional().default(""),
}).strict();

router.post("/livestream", textLimiter, async (req: AuthRequest, res) => {
  const data = parse(livestreamSchema, req.body, res); if (!data) return;
  const system = `Bạn là chuyên gia livestream Shopee Live / TikTok Live tại VN với 10 năm kinh nghiệm.`;
  const user = `Soạn kịch bản livestream ${data.duration} cho sản phẩm: ${data.productName}
${data.voucher ? `Voucher / quà tặng: ${data.voucher}` : ""}

Cấu trúc theo phút:

⏱️ 00:00-02:00 — Mở màn (chào, giới thiệu)
   Lời thoại mẫu: "..."

⏱️ 02:00-05:00 — Hook + tạo khan hiếm
   Lời thoại mẫu: "..."

⏱️ 05:00-15:00 — Demo / review chi tiết sản phẩm
   ...

⏱️ 15:00-20:00 — Flash voucher / mini game giữ chân
   ...

⏱️ 20:00-28:00 — Bán hàng cao trào, CTA dồn dập
   ...

⏱️ 28:00-30:00 — Đếm ngược cuối, chốt đơn
   ...

Kèm 5 mẹo giữ chân khán giả + 3 câu trả lời comment thường gặp.`;
  try {
    const text = await generateText(system, user, 3000);
    res.json({ text });
  } catch (err: any) {
    req.log?.error({ err }, "AI livestream error");
    res.status(500).json({ message: "Không thể tạo kịch bản." });
  }
});

const faqSchema = z.object({
  productName: STR_SHORT,
  category: STR_SHORT.optional().default(""),
}).strict();

router.post("/faq", textLimiter, async (req: AuthRequest, res) => {
  const data = parse(faqSchema, req.body, res); if (!data) return;
  const system = `Bạn là chuyên gia CSKH Shopee. Tạo bộ FAQ chuyên nghiệp, ngắn gọn, đầy đủ thông tin.`;
  const user = `Tạo 10 câu hỏi thường gặp + câu trả lời cho sản phẩm: ${data.productName}
${data.category ? `Ngành hàng: ${data.category}` : ""}

Bao phủ các chủ đề: chất lượng, sử dụng, bảo hành, ship, đổi trả, chính sách, voucher, combo, size/màu, hậu mãi.

Format:
❓ Q1: [câu hỏi]
✅ A: [trả lời ngắn gọn 2-3 câu]

❓ Q2: ...
...`;
  try {
    const text = await generateText(system, user);
    res.json({ text });
  } catch (err: any) {
    req.log?.error({ err }, "AI faq error");
    res.status(500).json({ message: "Không thể tạo FAQ." });
  }
});

const chatSchema = z.object({
  customerMessage: STR_LONG.min(1, "Thiếu tin nhắn khách"),
  productContext: STR_LONG.optional().default(""),
}).strict();

router.post("/chat-reply", textLimiter, async (req: AuthRequest, res) => {
  const data = parse(chatSchema, req.body, res); if (!data) return;
  const system = `Bạn là CSKH chuyên nghiệp của shop trên Shopee/Lazada/TikTok. Lịch sự, nhanh, có khả năng chốt đơn.`;
  const user = `Khách nhắn: "${data.customerMessage}"
${data.productContext ? `Bối cảnh sản phẩm: ${data.productContext}` : ""}

Đề xuất 3 phản hồi khác nhau:

🎩 PHẢN HỒI 1 — Lịch sự / Chuyên nghiệp:
"..."

⚡ PHẢN HỒI 2 — Nhanh / Tóm tắt:
"..."

🛒 PHẢN HỒI 3 — Hướng tới chốt đơn (kèm voucher / ưu đãi):
"..."

Cuối cùng: 1 mẹo nhỏ về tâm lý khách hàng.`;
  try {
    const text = await generateText(system, user);
    res.json({ text });
  } catch (err: any) {
    req.log?.error({ err }, "AI chat reply error");
    res.status(500).json({ message: "Không thể tạo phản hồi." });
  }
});

// ============ IMAGE TOOLS ============

const imgProductSchema = z.object({
  productName: STR_MED.min(1),
  style: PRODUCT_STYLE,
}).strict();

router.post("/image/product", imageLimiter, async (req: AuthRequest, res) => {
  const data = parse(imgProductSchema, req.body, res); if (!data) return;
  const styleMap: Record<string, string> = {
    studio: "professional studio photography, white seamless background, soft diffused lighting, ultra-sharp, e-commerce ready, centered composition",
    lifestyle: "lifestyle photography, natural daylight, modern Vietnamese home interior, warm tones, casual elegance, cozy atmosphere",
    beach: "summer beach scene, golden hour lighting, sand and tropical leaves, vibrant colors, vacation mood",
    holiday: "festive Vietnamese Tet holiday scene, red and gold decorations, traditional flowers, cheerful atmosphere",
    minimal: "minimalist flat lay, pastel background, top-down view, geometric composition, magazine-quality",
  };
  const prompt = `High-quality e-commerce product photo of: ${data.productName}. ${styleMap[data.style]}. No text, no logos, no watermarks. Photorealistic, 4K quality, ready for Shopee marketplace.`;
  try {
    const buf = await generateImageBuffer(prompt, IMAGE_MODEL_SIZE);
    res.json({ image: bufToDataUrl(buf) });
  } catch (err: any) {
    req.log?.error({ err }, "AI image product error");
    res.status(500).json({ message: "Không thể tạo ảnh. Thử lại sau." });
  }
});

const imgBannerSchema = z.object({
  mainText: STR_SHORT.min(1, "Thiếu nội dung chính"),
  subText: STR_SHORT.optional().default(""),
  theme: BANNER_THEME,
  productHint: STR_SHORT.optional().default(""),
}).strict();

router.post("/image/banner", imageLimiter, async (req: AuthRequest, res) => {
  const data = parse(imgBannerSchema, req.body, res); if (!data) return;
  const themeMap: Record<string, string> = {
    flash: "Flash sale design with red and yellow gradients, lightning bolts, urgent energetic mood",
    luxury: "Luxury premium banner with gold and black, elegant typography, high-end feel",
    tet: "Vietnamese Tet (Lunar New Year) festive design, red and gold, peach blossoms, lucky symbols",
    summer: "Bright summer sale banner, tropical colors, palm leaves, vibrant blue and orange",
    minimal: "Clean minimalist banner, white space, single accent color, modern sans-serif",
  };
  const prompt = `E-commerce promotional banner. ${themeMap[data.theme]}. Large bold Vietnamese text "${data.mainText}"${data.subText ? ` with subtitle "${data.subText}"` : ""}.${data.productHint ? ` Featuring ${data.productHint}.` : ""} Designed for Shopee/TikTok Shop marketing. Eye-catching, professional, high-conversion design. 1:1 square format.`;
  try {
    const buf = await generateImageBuffer(prompt, IMAGE_MODEL_SIZE);
    res.json({ image: bufToDataUrl(buf) });
  } catch (err: any) {
    req.log?.error({ err }, "AI image banner error");
    res.status(500).json({ message: "Không thể tạo banner." });
  }
});

const imgLogoSchema = z.object({
  shopName: STR_SHORT.min(1),
  industry: STR_SHORT.optional().default(""),
  style: LOGO_STYLE,
}).strict();

router.post("/image/logo", imageLimiter, async (req: AuthRequest, res) => {
  const data = parse(imgLogoSchema, req.body, res); if (!data) return;
  const styleMap: Record<string, string> = {
    modern: "modern minimalist logo, clean geometric shapes, bold sans-serif typography",
    cute: "cute mascot logo, friendly cartoon character, rounded shapes, pastel colors",
    luxury: "luxury elegant logo, gold and black, serif typography, sophisticated",
    vintage: "vintage retro logo, hand-drawn feel, warm earth tones, classic emblem",
    sport: "dynamic sport logo, sharp angles, vibrant colors, energetic motion",
  };
  const prompt = `Professional logo design for an online shop named "${data.shopName}"${data.industry ? ` selling ${data.industry}` : ""}. ${styleMap[data.style]}. White background, centered, scalable, memorable, suitable for avatar on Shopee/TikTok Shop. Square 1:1 format.`;
  try {
    const buf = await generateImageBuffer(prompt, IMAGE_MODEL_SIZE);
    res.json({ image: bufToDataUrl(buf) });
  } catch (err: any) {
    req.log?.error({ err }, "AI image logo error");
    res.status(500).json({ message: "Không thể tạo logo." });
  }
});

const imgLifestyleSchema = z.object({
  productName: STR_MED.min(1),
  scene: SCENE,
}).strict();

router.post("/image/lifestyle", imageLimiter, async (req: AuthRequest, res) => {
  const data = parse(imgLifestyleSchema, req.body, res); if (!data) return;
  const sceneMap: Record<string, string> = {
    home: "cozy modern Vietnamese living room, warm afternoon light through window",
    cafe: "trendy Saigon cafe interior, hipster atmosphere, wood and plants",
    office: "modern minimalist office desk, productivity setup, natural light",
    outdoor: "outdoor urban scene, Vietnamese street, vibrant city life",
    gym: "modern fitness gym, energetic mood, workout equipment background",
  };
  const prompt = `Lifestyle product photography showing: ${data.productName}, prominently featured in ${sceneMap[data.scene]}. Real human (Vietnamese) using or interacting with the product naturally. Professional commercial photography, photorealistic, magazine quality. No text or watermarks.`;
  try {
    const buf = await generateImageBuffer(prompt, IMAGE_MODEL_SIZE);
    res.json({ image: bufToDataUrl(buf) });
  } catch (err: any) {
    req.log?.error({ err }, "AI image lifestyle error");
    res.status(500).json({ message: "Không thể tạo ảnh lifestyle." });
  }
});

export default router;
