import { Router } from "express";
import { db, affiliateLinksTable, usersTable, dealsTable } from "@workspace/db";
import { eq, desc, ilike, or, ne, sql } from "drizzle-orm";
import { randomBytes } from "crypto";
import { optionalAuth, AuthRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";
import { convertShopeeLink } from "../lib/vnsi-affiliate";

const router = Router();

const SHOPEE_IMG_CDN = "https://down-vn.img.susercontent.com/file/";

const PLATFORM_RATES: Record<string, number> = {
  shopee: 12,
  lazada: 10,
  tiktok: 9,
  unknown: 8,
};

type Platform = "shopee" | "lazada" | "tiktok" | "unknown";

function detectPlatform(rawUrl: string): Platform {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    if (host.includes("shopee")) return "shopee";
    if (host.includes("lazada")) return "lazada";
    if (host.includes("tiktok")) return "tiktok";
    return "unknown";
  } catch {
    return "unknown";
  }
}

function parseShopeeUrl(rawUrl: string): { shopId: string; itemId: string } | null {
  try {
    const url = new URL(rawUrl);
    if (!url.hostname.includes("shopee")) return null;
    const iMatch = url.pathname.match(/[.-]i\.(\d+)\.(\d+)/);
    if (iMatch) return { shopId: iMatch[1], itemId: iMatch[2] };
    const shopMatch = url.pathname.match(/\/shop\/(\d+)\/product\/(\d+)/);
    if (shopMatch) return { shopId: shopMatch[1], itemId: shopMatch[2] };
    const parts = url.pathname.replace(/^\//, "").split("/");
    if (parts.length >= 2 && /^\d+$/.test(parts[0]) && /^\d+$/.test(parts[1])) {
      return { shopId: parts[0], itemId: parts[1] };
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchShopeeProduct(shopId: string, itemId: string) {
  const apiUrl = `https://shopee.vn/api/v4/item/get?itemid=${itemId}&shopid=${shopId}`;
  const res = await fetch(apiUrl, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Referer": "https://shopee.vn/",
      "Accept": "application/json",
      "Accept-Language": "vi-VN,vi;q=0.9",
      "x-api-source": "pc",
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.json() as any;
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("84") && digits.length === 11) return "0" + digits.slice(2);
  return digits;
}

// Generate a sub-ID that encodes the user/phone for Shopee tracking
function buildSubId(userId: number | null, phone: string | null): string {
  if (userId) return `u${userId}`;
  if (phone) return `p${phone.replace(/\D/g, "").slice(-8)}`;
  return "anon";
}

const SHOPEE_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Referer": "https://shopee.vn/",
  "Accept": "application/json",
  "Accept-Language": "vi-VN,vi;q=0.9",
  "x-api-source": "pc",
};

// GET /api/affiliate/suggestions?url=...&keyword=...&category=... (public)
// Returns similar deals from the platform DB, sorted by total_orders desc
router.get("/suggestions", async (req, res) => {
  const { url, keyword: qKeyword, category: qCategory } = req.query as Record<string, string>;

  let searchKeyword = qKeyword?.trim() ?? "";
  let searchCategory = qCategory?.trim() ?? "";

  // Extract keyword + category from Shopee product URL if provided
  if (url && !searchKeyword) {
    const parsed = parseShopeeUrl(url);
    if (parsed) {
      try {
        const data = await fetchShopeeProduct(parsed.shopId, parsed.itemId);
        const item = data?.data?.item_basic || data?.item_basic;
        if (item?.name) {
          // Take first 3 meaningful words as keyword
          searchKeyword = (item.name as string)
            .split(/\s+/)
            .filter((w: string) => w.length > 1)
            .slice(0, 3)
            .join(" ");
        }
      } catch { /* fallback to empty */ }
    }
  }

  try {
    let deals;

    if (searchKeyword) {
      // First: keyword-matched deals in same category or any category, sorted by sales
      const kwFilter = or(
        ilike(dealsTable.title, `%${searchKeyword}%`),
        ilike(dealsTable.shopName, `%${searchKeyword}%`)
      );
      deals = await db
        .select()
        .from(dealsTable)
        .where(sql`${dealsTable.isActive} = true AND (${kwFilter})`)
        .orderBy(desc(dealsTable.totalOrders), desc(dealsTable.isTrending))
        .limit(8);

      // If fewer than 4 keyword matches, pad with trending deals
      if (deals.length < 4) {
        const existingIds = deals.map(d => d.id);
        const trending = await db
          .select()
          .from(dealsTable)
          .where(sql`${dealsTable.isActive} = true AND ${dealsTable.id} != ALL(ARRAY[${sql.raw(existingIds.length ? existingIds.join(",") : "0")}]::int[])`)
          .orderBy(desc(dealsTable.totalOrders), desc(dealsTable.isTrending))
          .limit(8 - deals.length);
        deals = [...deals, ...trending];
      }
    } else {
      // No keyword — return top-selling / trending deals
      deals = await db
        .select()
        .from(dealsTable)
        .where(sql`${dealsTable.isActive} = true`)
        .orderBy(desc(dealsTable.totalOrders), desc(dealsTable.isTrending))
        .limit(8);
    }

    const suggestions = deals.map(d => {
      const price = d.discountedPrice ? Number(d.discountedPrice) : Number(d.originalPrice);
      const cb = Number(d.cashbackPercent);
      const parsed = parseShopeeUrl(d.shopeeUrl);
      return {
        platform: "shopee",
        shopId: parsed?.shopId ?? null,
        itemId: parsed?.itemId ?? null,
        dealId: d.id,
        productTitle: d.title,
        productImage: d.imageUrl,
        productPrice: price || null,
        shopName: d.shopName,
        rating: d.rating ? Number(d.rating) : null,
        totalSold: d.totalOrders,
        cashbackPercent: cb,
        cashbackAmount: price ? Math.round(price * cb / 100) : null,
        originalUrl: d.shopeeUrl,
        available: true,
      };
    });

    res.json(suggestions);
  } catch (err) {
    logger.warn({ err }, "Suggestions fetch failed");
    res.json([]);
  }
});

// GET /api/affiliate/preview?url=... (public)
router.get("/preview", optionalAuth, async (req: AuthRequest, res) => {
  const { url } = req.query as { url?: string };
  if (!url) {
    res.status(400).json({ message: "Vui lòng cung cấp URL sản phẩm" });
    return;
  }

  const platform = detectPlatform(url);
  const cashbackPercent = PLATFORM_RATES[platform];

  if (platform === "lazada") {
    res.json({ platform: "lazada", productTitle: null, productImage: null, productPrice: null, shopName: null, rating: null, totalSold: null, cashbackPercent, cashbackAmount: null, originalUrl: url, available: false });
    return;
  }
  if (platform === "tiktok") {
    res.json({ platform: "tiktok", productTitle: null, productImage: null, productPrice: null, shopName: null, rating: null, totalSold: null, cashbackPercent, cashbackAmount: null, originalUrl: url, available: false });
    return;
  }
  if (platform === "shopee") {
    const parsed = parseShopeeUrl(url);
    if (!parsed) {
      res.status(400).json({ message: "URL Shopee không hợp lệ. Vui lòng dán link sản phẩm từ shopee.vn" });
      return;
    }
    try {
      const data = await fetchShopeeProduct(parsed.shopId, parsed.itemId);
      const item = data?.data?.item_basic || data?.item_basic;
      if (!item) {
        res.json({ platform: "shopee", shopId: parsed.shopId, itemId: parsed.itemId, productTitle: null, productImage: null, productPrice: null, shopName: null, rating: null, totalSold: null, cashbackPercent, cashbackAmount: null, originalUrl: url, available: false });
        return;
      }
      const priceRaw = item.price_min || item.price;
      const price = priceRaw ? Math.round(priceRaw / 100000) : null;
      const imageCode = Array.isArray(item.images) ? item.images[0] : item.image;
      const imageUrl = imageCode ? `${SHOPEE_IMG_CDN}${imageCode}` : null;
      const rating = item.item_rating?.rating_star ?? null;
      const sold = item.historical_sold ?? item.sold ?? 0;
      res.json({
        platform: "shopee", shopId: parsed.shopId, itemId: parsed.itemId,
        productTitle: item.name ?? null, productImage: imageUrl, productPrice: price,
        shopName: item.shop_name ?? null,
        rating: rating ? Math.round(rating * 10) / 10 : null, totalSold: sold,
        cashbackPercent, cashbackAmount: price ? Math.round(price * cashbackPercent / 100) : null,
        originalUrl: url, available: true,
      });
    } catch (err) {
      logger.warn({ err, shopId: parsed.shopId, itemId: parsed.itemId }, "Shopee API fetch failed");
      res.json({ platform: "shopee", shopId: parsed.shopId, itemId: parsed.itemId, productTitle: null, productImage: null, productPrice: null, shopName: null, rating: null, totalSold: null, cashbackPercent, cashbackAmount: null, originalUrl: url, available: false });
    }
    return;
  }

  res.status(400).json({ message: "Chỉ hỗ trợ link từ Shopee, Lazada và TikTok Shop" });
});

// POST /api/affiliate/links — create link (auth optional; phone for guest/family sharing)
router.post("/links", optionalAuth, async (req: AuthRequest, res) => {
  const { url, productTitle, productImage, productPrice, shopName, shopId, itemId, cashbackPercent, platform, phone } = req.body;

  if (!url) {
    res.status(400).json({ message: "Thiếu URL gốc" });
    return;
  }

  let resolvedUserId = req.userId ?? null;
  let resolvedPhone: string | null = phone ? normalizePhone(String(phone)) : null;

  if (!resolvedUserId && !resolvedPhone) {
    res.status(400).json({ message: "Vui lòng nhập số điện thoại để nhận tiền hoàn" });
    return;
  }

  if (resolvedPhone && (resolvedPhone.length !== 10 || !resolvedPhone.startsWith("0"))) {
    res.status(400).json({ message: "Số điện thoại không hợp lệ (phải là SĐT Việt Nam 10 chữ số)" });
    return;
  }

  // Family sharing: if phone provided and a registered user has that phone → link to their account
  if (resolvedPhone && !resolvedUserId) {
    const [phoneUser] = await db.select({ id: usersTable.id })
      .from(usersTable).where(eq(usersTable.phone, resolvedPhone)).limit(1);
    if (phoneUser) {
      resolvedUserId = phoneUser.id;
      resolvedPhone = null; // linked to account, no need to store phone separately
    }
  }

  const trackingCode = randomBytes(6).toString("hex");
  const subId = buildSubId(resolvedUserId, resolvedPhone);

  const [link] = await db.insert(affiliateLinksTable).values({
    userId: resolvedUserId,
    phone: resolvedUserId ? null : resolvedPhone,
    trackingCode,
    originalUrl: url,
    shopId: shopId ?? null,
    itemId: itemId ?? null,
    productTitle: productTitle ?? null,
    productImage: productImage ?? null,
    productPrice: productPrice ? String(productPrice) : null,
    shopName: shopName ?? null,
    cashbackPercent: String(cashbackPercent ?? 12),
  }).returning();

  convertShopeeLink(url, [subId])
    .then(async (result) => {
      if (result?.shortLink) {
        await db.update(affiliateLinksTable)
          .set({ affiliateUrl: result.shortLink })
          .where(eq(affiliateLinksTable.id, link.id));
      }
    })
    .catch(() => {});

  res.status(201).json({ ...formatLink(link, platform ?? "shopee"), subId });
});

// GET /api/affiliate/links — list by userId (auth) OR phone (query param)
router.get("/links", optionalAuth, async (req: AuthRequest, res) => {
  const { phone } = req.query as { phone?: string };
  const resolvedUserId = req.userId ?? null;
  const resolvedPhone = phone ? normalizePhone(String(phone)) : null;

  if (!resolvedUserId && !resolvedPhone) {
    res.json([]);
    return;
  }

  let links;
  if (resolvedUserId) {
    links = await db.select().from(affiliateLinksTable)
      .where(eq(affiliateLinksTable.userId, resolvedUserId))
      .orderBy(desc(affiliateLinksTable.createdAt));
  } else {
    links = await db.select().from(affiliateLinksTable)
      .where(eq(affiliateLinksTable.phone, resolvedPhone!))
      .orderBy(desc(affiliateLinksTable.createdAt));
  }

  res.json(links.map(l => formatLink(l, "shopee")));
});

// GET /api/affiliate/go/:code — redirect (track click)
router.get("/go/:code", async (req, res) => {
  const { code } = req.params;
  const [link] = await db.select().from(affiliateLinksTable)
    .where(eq(affiliateLinksTable.trackingCode, code)).limit(1);

  if (!link || !link.isActive) {
    res.status(404).send("Link không tồn tại hoặc đã bị vô hiệu hóa");
    return;
  }

  await db.update(affiliateLinksTable)
    .set({ clickCount: link.clickCount + 1 })
    .where(eq(affiliateLinksTable.trackingCode, code));

  const destination = link.affiliateUrl || link.originalUrl;
  res.redirect(302, destination);
});

function formatLink(link: typeof affiliateLinksTable.$inferSelect, platform: string) {
  return {
    id: link.id,
    userId: link.userId,
    phone: link.phone,
    trackingCode: link.trackingCode,
    originalUrl: link.originalUrl,
    affiliateUrl: link.affiliateUrl,
    platform,
    shopId: link.shopId,
    itemId: link.itemId,
    productTitle: link.productTitle,
    productImage: link.productImage,
    productPrice: link.productPrice ? Number(link.productPrice) : null,
    shopName: link.shopName,
    cashbackPercent: Number(link.cashbackPercent),
    cashbackAmount: link.productPrice
      ? Math.round(Number(link.productPrice) * Number(link.cashbackPercent) / 100)
      : null,
    clickCount: link.clickCount,
    isActive: link.isActive,
    createdAt: link.createdAt,
  };
}

export default router;
