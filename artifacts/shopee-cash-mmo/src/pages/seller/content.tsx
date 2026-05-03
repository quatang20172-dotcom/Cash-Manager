import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Copy, CheckCircle2, Facebook, Pencil, Sparkles, Megaphone, Star, Flame, Zap, MessageCircle } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type ShopLink = {
  id: number;
  productTitle: string;
  platform: string;
  shortCode: string;
  commissionPercent: number;
  status: string;
};

type Template = {
  id: string;
  platform: "facebook" | "zalo" | "tiktok";
  type: "sale" | "review" | "announce" | "viral";
  title: string;
  body: string;
  emoji: string;
};

const TEMPLATES: Template[] = [
  // FACEBOOK
  {
    id: "fb1", platform: "facebook", type: "sale", title: "Flash Sale + Hoàn tiền", emoji: "🔥",
    body: `🔥 DEAL SỐC HÔM NAY - KHÔNG MUA LÀ TIẾC!

📦 Sản phẩm: [TÊN SẢN PHẨM]
💸 Hoàn tiền ngay lên đến [HOA_HONG]% khi mua qua link bên dưới
⚡ Số lượng có hạn - Nhanh tay kẻo hết!

👇 LINK MUA HÀNG (kèm hoàn tiền):
[LINK]

✅ Bảo hành chính hãng
✅ Giao hàng nhanh toàn quốc
✅ Hoàn tiền tự động về ví

#deal #hoantien #muahangnhanh #[PLATFORM]`,
  },
  {
    id: "fb2", platform: "facebook", type: "review", title: "Review chân thực", emoji: "⭐",
    body: `⭐ REVIEW THẬT TỪ NGƯỜI DÙNG THẬT ⭐

Mình vừa nhận được [TÊN SẢN PHẨM] và thực sự ấn tượng! Chất lượng xứng đáng với giá tiền, đóng gói cẩn thận.

Điểm cộng:
✔️ Chất lượng tốt hơn kỳ vọng
✔️ Giao hàng đúng hẹn
✔️ Hoàn tiền [HOA_HONG]% qua SCM nhanh gọn

Ai đang cần thì order ngay nhé:
🔗 [LINK]

Mình mua qua link này được hoàn tiền luôn, recommend 10/10 🙌`,
  },
  {
    id: "fb3", platform: "facebook", type: "announce", title: "Ra mắt sản phẩm mới", emoji: "🎉",
    body: `🎉 MỚI VỀ! [TÊN SẢN PHẨM]

Shop mình vừa cập nhật sản phẩm HOT mới nhất! Đặc biệt trong tháng này bạn được hoàn lại [HOA_HONG]% tiền mặt khi mua qua link riêng của mình.

📌 Chi tiết sản phẩm tại đây:
👉 [LINK]

💰 Hoàn tiền tự động - không cần nhập mã
📦 Ship ngay trong ngày
💬 Inbox mình nếu cần tư vấn thêm nhé!`,
  },
  {
    id: "fb4", platform: "facebook", type: "viral", title: "Tag bạn bè cùng mua", emoji: "👫",
    body: `👫 TAG NGƯỜI BẠN MUỐN MUA CÙNG!

[TÊN SẢN PHẨM] đang có deal cực ngon — ai mua qua link này sẽ được hoàn lại [HOA_HONG]% tiền mặt thẳng vào ví!

💡 Mẹo tiết kiệm: Tag 2-3 người bạn, mua chung để tiết kiệm thêm phí ship!

🛒 Link mua (có hoàn tiền): [LINK]

Comment "MUA" bên dưới mình rep ngay nha! 👇`,
  },
  {
    id: "fb5", platform: "facebook", type: "sale", title: "Cuối tuần sale lớn", emoji: "🛍️",
    body: `🛍️ CUỐI TUẦN VUI VẺ - MUA SẮM THOẢI MÁI!

[TÊN SẢN PHẨM] đang giảm giá cuối tuần + hoàn thêm [HOA_HONG]% khi mua qua link của shop mình.

Mua = vừa được giảm giá + vừa được hoàn tiền 💰

👉 Đặt ngay kẻo hết: [LINK]

Freeship đơn từ 150k | Giao 2h nội thành`,
  },
  {
    id: "fb6", platform: "facebook", type: "announce", title: "Combo tiết kiệm", emoji: "📦",
    body: `📦 COMBO TIẾT KIỆM CỰC CHẤT!

Mua [TÊN SẢN PHẨM] hôm nay qua link hoàn tiền của mình, bạn sẽ tiết kiệm được [HOA_HONG]% so với mua trực tiếp!

Cách lấy hoàn tiền:
1️⃣ Click link bên dưới
2️⃣ Mua hàng bình thường
3️⃣ Hoàn tiền tự vào ví sau khi đơn hoàn tất ✅

🔗 Link: [LINK]`,
  },

  // ZALO
  {
    id: "zl1", platform: "zalo", type: "sale", title: "Tin nhắn nhóm Zalo deal hot", emoji: "💬",
    body: `💬 Deal HOT hôm nay - mình chia sẻ nè!

Sản phẩm: [TÊN SẢN PHẨM]
Hoàn tiền: [HOA_HONG]% khi mua qua link này

Link: [LINK]

Mua xong tiền hoàn tự vào ví, không cần làm gì thêm. Ai cần thì mua nhanh nha, hàng có hạn 🙏`,
  },
  {
    id: "zl2", platform: "zalo", type: "review", title: "Review ngắn Zalo OA", emoji: "✅",
    body: `✅ [TÊN SẢN PHẨM] - Dùng rồi mới thấy ngon!

Mình đã dùng được 2 tuần, chất lượng ổn định, rất hài lòng. Ai đang tìm sản phẩm này thì mua qua link bên dưới được hoàn [HOA_HONG]% nhé:

👉 [LINK]

Hỏi thêm cứ nhắn mình 😊`,
  },
  {
    id: "zl3", platform: "zalo", type: "announce", title: "Chia sẻ cộng đồng Zalo", emoji: "📣",
    body: `📣 Mọi người ơi, mình tìm được deal ngon!

[TÊN SẢN PHẨM] đang có chương trình hoàn tiền [HOA_HONG]% — mua qua link này là được tự động, không cần nhập gì cả.

Link mua (có hoàn tiền): [LINK]

Mình dùng dịch vụ hoàn tiền SCM, uy tín rồi, ai chưa biết có thể thử lần đầu luôn 🤗`,
  },
  {
    id: "zl4", platform: "zalo", type: "viral", title: "Gợi ý cho bạn bè", emoji: "🤝",
    body: `🤝 Gợi ý cho ai đang cần:

[TÊN SẢN PHẨM] — chất lượng tốt, giá hợp lý. Đặc biệt mua qua link này còn được hoàn [HOA_HONG]% tiền mặt.

Link: [LINK]

Không mất gì thêm, chỉ cần mua qua đúng link là được tiền về ví. Chia sẻ cho ai cần nhé! 👋`,
  },
  {
    id: "zl5", platform: "zalo", type: "sale", title: "Flash sale 24h Zalo", emoji: "⏰",
    body: `⏰ CHỈ HÔM NAY THÔI!

[TÊN SẢN PHẨM] đang flash sale + hoàn thêm [HOA_HONG]% nếu mua qua link riêng của mình.

Đặt ngay: [LINK]

Hết giờ là hết ưu đãi nha mọi người 🏃`,
  },
  {
    id: "zl6", platform: "zalo", type: "announce", title: "Thông báo sản phẩm mới", emoji: "🆕",
    body: `🆕 CẬP NHẬT SẢN PHẨM MỚI!

Shop mình vừa có thêm [TÊN SẢN PHẨM]. Khách hàng thân thiết đặt qua link bên dưới được hoàn ngay [HOA_HONG]%.

Xem và đặt hàng: [LINK]

Cảm ơn mọi người đã ủng hộ shop! 🙏❤️`,
  },

  // TIKTOK
  {
    id: "tt1", platform: "tiktok", type: "viral", title: "Caption video TikTok viral", emoji: "🎵",
    body: `🎵 POV: Tìm được deal hoàn tiền cực ngon

[TÊN SẢN PHẨM] + hoàn tiền [HOA_HONG]% = WIN 🏆

Link trong bio / Link: [LINK]

#muasam #hoantien #dealngon #[PLATFORM] #tiktokshop #tiktokviral`,
  },
  {
    id: "tt2", platform: "tiktok", type: "review", title: "Unboxing + review TikTok", emoji: "📦",
    body: `📦 UNBOXING [TÊN SẢN PHẨM]

Đặt qua link này được hoàn [HOA_HONG]% tiền mặt ngay sau khi đơn hoàn tất!

👆 Link trong bio
🔗 [LINK]

#unboxing #review #hoantien #muasam #[PLATFORM] #tiktokviral #xuhuong`,
  },
  {
    id: "tt3", platform: "tiktok", type: "sale", title: "TikTok Flash Sale", emoji: "⚡",
    body: `⚡ FLASH SALE ALERT!

[TÊN SẢN PHẨM] - Số lượng có hạn!
💰 Hoàn tiền [HOA_HONG]% khi dùng link này

🛒 Mua ngay: [LINK]

⏰ Deal kết thúc cuối ngày hôm nay!
#flashsale #sale #[PLATFORM] #deal #tiktokmademebuyit`,
  },
  {
    id: "tt4", platform: "tiktok", type: "announce", title: "Giới thiệu sản phẩm TikTok", emoji: "✨",
    body: `✨ Giới thiệu: [TÊN SẢN PHẨM]

Vì sao mình recommend:
✅ Chất lượng xịn
✅ Giá tốt
✅ Hoàn tiền [HOA_HONG]% khi mua qua link của mình

Link mua: [LINK]

Follow để không bỏ lỡ deal hot hàng ngày! 💫
#recommend #muasam #[PLATFORM] #tiktokviral`,
  },
  {
    id: "tt5", platform: "tiktok", type: "viral", title: "Duet/Stitch hook", emoji: "🤙",
    body: `🤙 Bạn có biết mẹo mua [TÊN SẢN PHẨM] được hoàn [HOA_HONG]% không?

Chỉ cần mua qua link này là xong:
[LINK]

Tiền về ví tự động, không cần làm gì thêm 🤑

#meomuasam #cashback #hoantien #[PLATFORM] #tiktokhacks`,
  },
  {
    id: "tt6", platform: "tiktok", type: "review", title: "Before/After review", emoji: "💡",
    body: `💡 Trước khi mua [TÊN SẢN PHẨM], mình không biết có thể hoàn [HOA_HONG]% tiền mặt...

Bây giờ thì biết rồi 😤 Chia sẻ luôn cho bạn:

Link (có hoàn tiền): [LINK]

Save lại dùng sau nha! 🔖
#mua #hoantien #[PLATFORM] #review #chiase`,
  },
];

const TYPE_COLORS: Record<string, string> = {
  sale: "bg-red-100 text-red-700",
  review: "bg-blue-100 text-blue-700",
  announce: "bg-purple-100 text-purple-700",
  viral: "bg-green-100 text-green-700",
};
const TYPE_LABELS: Record<string, string> = {
  sale: "Sale", review: "Review", announce: "Ra mắt", viral: "Viral",
};
const PLATFORM_ICONS: Record<string, React.ReactNode> = {
  facebook: <Facebook className="w-4 h-4 text-blue-600" />,
  zalo: <MessageCircle className="w-4 h-4 text-blue-400" />,
  tiktok: <span className="text-xs font-black text-gray-900">TT</span>,
};
const PLATFORM_LABELS_MAP: Record<string, string> = {
  facebook: "Facebook", zalo: "Zalo", tiktok: "TikTok",
};
const PLATFORM_LINK_LABELS: Record<string, string> = {
  shopee: "Shopee", lazada: "Lazada", tiktok: "TikTok Shop",
};

function buildPreview(template: Template, link: ShopLink | null, shortUrl: string) {
  let text = template.body;
  text = text.replace(/\[TÊN SẢN PHẨM\]/g, link ? link.productTitle : "[Tên sản phẩm]");
  text = text.replace(/\[HOA_HONG\]/g, link ? String(link.commissionPercent) : "XX");
  text = text.replace(/\[LINK\]/g, link ? shortUrl : "[Link sản phẩm]");
  text = text.replace(/\[PLATFORM\]/g, link ? (PLATFORM_LINK_LABELS[link.platform] || link.platform) : "[Sàn]");
  return text;
}

export default function SellerContent() {
  const { toast } = useToast();
  const [links, setLinks] = useState<ShopLink[]>([]);
  const [selectedLinkId, setSelectedLinkId] = useState<string>("");
  const [activePlatform, setActivePlatform] = useState<"facebook" | "zalo" | "tiktok">("facebook");
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const BASE_URL = typeof window !== "undefined" ? window.location.origin : "";
  const APP_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

  useEffect(() => {
    const t = localStorage.getItem("token");
    fetch(`${APP_BASE}/api/seller-links/`, {
      headers: { Authorization: `Bearer ${t}` },
    }).then(r => r.ok ? r.json() : []).then((data: ShopLink[]) => {
      setLinks(data.filter(l => l.status !== "deleted" && l.status !== "paused"));
    });
  }, []);

  const selectedLink = links.find(l => String(l.id) === selectedLinkId) || null;
  const shortUrl = selectedLink ? `${BASE_URL}${APP_BASE}/api/seller-links/r/${selectedLink.shortCode}` : "[Link sản phẩm]";

  const filteredTemplates = TEMPLATES.filter(t => t.platform === activePlatform);

  const preview = useMemo(() => {
    if (!selectedTemplate) return null;
    return buildPreview(selectedTemplate, selectedLink, shortUrl);
  }, [selectedTemplate, selectedLink, shortUrl]);

  const copyTemplate = (template: Template) => {
    const text = buildPreview(template, selectedLink, shortUrl);
    navigator.clipboard.writeText(text);
    setCopiedId(template.id);
    toast({ title: "Đã copy!", description: "Nội dung đã sao chép vào clipboard" });
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="bg-gradient-to-br from-purple-600 to-indigo-700 rounded-2xl p-6 text-white">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
            <Pencil className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-black">Studio Nội dung Marketing</h1>
            <p className="text-sm text-white/70">Template caption sẵn cho Facebook, Zalo, TikTok — copy & đăng ngay</p>
          </div>
        </div>
      </div>

      {/* Setup bar */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
          <div className="flex-1 min-w-0">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5 block">Chọn sản phẩm muốn quảng cáo</label>
            <Select value={selectedLinkId} onValueChange={setSelectedLinkId}>
              <SelectTrigger className="max-w-sm">
                <SelectValue placeholder={links.length === 0 ? "Chưa có link nào — hãy tạo link trước" : "Chọn sản phẩm..."} />
              </SelectTrigger>
              <SelectContent>
                {links.map(l => (
                  <SelectItem key={l.id} value={String(l.id)}>
                    {l.productTitle} · {PLATFORM_LINK_LABELS[l.platform]} {l.commissionPercent}%
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {selectedLink && (
            <div className="bg-green-50 border border-green-200 rounded-xl px-4 py-2 text-sm text-green-700 font-semibold flex items-center gap-2 shrink-0">
              <CheckCircle2 className="w-4 h-4" />
              Sản phẩm đã chọn · Hoa hồng {selectedLink.commissionPercent}%
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Template list */}
        <div className="lg:col-span-3 space-y-4">
          {/* Platform tabs */}
          <div className="flex gap-2">
            {(["facebook", "zalo", "tiktok"] as const).map(p => (
              <button
                key={p}
                onClick={() => { setActivePlatform(p); setSelectedTemplate(null); }}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${activePlatform === p ? "bg-purple-600 text-white shadow-md" : "bg-white border border-gray-100 text-gray-600 hover:bg-gray-50"}`}
              >
                {PLATFORM_ICONS[p]}
                {PLATFORM_LABELS_MAP[p]}
              </button>
            ))}
          </div>

          {/* Templates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredTemplates.map(template => (
              <div
                key={template.id}
                onClick={() => setSelectedTemplate(template)}
                className={`bg-white rounded-xl border p-4 cursor-pointer transition-all hover:shadow-md ${selectedTemplate?.id === template.id ? "border-purple-400 ring-2 ring-purple-200 shadow-md" : "border-gray-100 hover:border-gray-200"}`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{template.emoji}</span>
                    <span className="text-sm font-bold text-gray-800">{template.title}</span>
                  </div>
                  <Badge className={`text-[10px] shrink-0 ${TYPE_COLORS[template.type]}`}>
                    {TYPE_LABELS[template.type]}
                  </Badge>
                </div>
                <p className="text-xs text-gray-400 line-clamp-2 leading-relaxed">
                  {template.body.slice(0, 100)}...
                </p>
                <div className="flex items-center justify-between mt-3">
                  <button
                    onClick={e => { e.stopPropagation(); copyTemplate(template); }}
                    className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all ${copiedId === template.id ? "bg-green-100 text-green-700" : "bg-purple-50 text-purple-700 hover:bg-purple-100"}`}
                  >
                    {copiedId === template.id ? <><CheckCircle2 className="w-3.5 h-3.5" /> Đã copy!</> : <><Copy className="w-3.5 h-3.5" /> Copy nhanh</>}
                  </button>
                  {selectedTemplate?.id === template.id && (
                    <span className="text-[10px] text-purple-500 font-semibold">Đang xem preview ▶</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Preview panel */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm sticky top-4">
            <div className="px-5 py-4 border-b border-gray-50 flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-gray-800">Preview nội dung</p>
                <p className="text-xs text-gray-400">{selectedTemplate ? selectedTemplate.title : "Chọn template để xem preview"}</p>
              </div>
              {selectedTemplate && (
                <button
                  onClick={() => copyTemplate(selectedTemplate)}
                  className={`flex items-center gap-1.5 text-sm font-bold px-4 py-2 rounded-xl transition-all ${copiedId === selectedTemplate.id ? "bg-green-500 text-white" : "bg-purple-600 text-white hover:bg-purple-700"}`}
                >
                  {copiedId === selectedTemplate.id ? <><CheckCircle2 className="w-4 h-4" /> Đã copy!</> : <><Copy className="w-4 h-4" /> Copy</>}
                </button>
              )}
            </div>
            <div className="p-5 min-h-64">
              {!selectedTemplate ? (
                <div className="h-48 flex flex-col items-center justify-center text-gray-300">
                  <Sparkles className="w-10 h-10 mb-3" />
                  <p className="text-sm text-center">Chọn một template bên trái để xem preview</p>
                </div>
              ) : (
                <pre className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap font-sans">{preview}</pre>
              )}
            </div>
            {selectedTemplate && !selectedLinkId && (
              <div className="px-5 pb-4">
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-700">
                  💡 Chọn sản phẩm ở trên để tự động điền tên & link vào nội dung
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tips */}
      <div className="bg-gradient-to-r from-gray-50 to-gray-100 rounded-2xl p-5 border border-gray-200">
        <h3 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2">
          <Zap className="w-4 h-4 text-yellow-500" /> Mẹo đăng nội dung hiệu quả
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-gray-600">
          <div className="flex items-start gap-2">
            <span className="text-base shrink-0">⏰</span>
            <span>Đăng vào buổi tối 20h-22h và cuối tuần để tiếp cận nhiều người nhất</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-base shrink-0">📸</span>
            <span>Thêm ảnh/video sản phẩm thật trước khi đăng để tăng độ tin tưởng</span>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-base shrink-0">🔄</span>
            <span>Chia sẻ lại bài viết trong 3-5 group/nhóm liên quan để tăng tiếp cận</span>
          </div>
        </div>
      </div>
    </div>
  );
}
