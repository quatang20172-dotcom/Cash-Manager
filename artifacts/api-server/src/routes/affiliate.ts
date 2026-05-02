import { Router } from "express";
import { db, affiliateLinksTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { randomBytes } from "crypto";
import { requireAuth, AuthRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router = Router();

const SHOPEE_CASHBACK_DEFAULT = 12;
const SHOPEE_IMG_CDN = "https://down-vn.img.susercontent.com/file/";

function parseShopeeUrl(rawUrl: string): { shopId: string; itemId: string } | null {
  try {
    const url = new URL(rawUrl);
    if (!url.hostname.includes("shopee")) return null;

    // Format: /product-name-i.{shopId}.{itemId}
    const iMatch = url.pathname.match(/[.-]i\.(\d+)\.(\d+)/);
    if (iMatch) return { shopId: iMatch[1], itemId: iMatch[2] };

    // Format: /shop/{shopId}/product/{itemId}
    const shopMatch = url.pathname.match(/\/shop\/(\d+)\/product\/(\d+)/);
    if (shopMatch) return { shopId: shopMatch[1], itemId: shopMatch[2] };

    // Format: /{shopId}/{itemId} (some short links)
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
  const json = await res.json() as any;
  return json;
}

// GET /api/affiliate/preview?url=...
router.get("/preview", requireAuth, async (req: AuthRequest, res) => {
  const { url } = req.query as { url?: string };
  if (!url) {
    res.status(400).json({ message: "Vui lòng cung cấp URL Shopee" });
    return;
  }

  const parsed = parseShopeeUrl(url);
  if (!parsed) {
    res.status(400).json({ message: "URL không hợp lệ. Vui lòng dán link sản phẩm từ Shopee.vn" });
    return;
  }

  try {
    const data = await fetchShopeeProduct(parsed.shopId, parsed.itemId);
    const item = data?.data?.item_basic || data?.item_basic;

    if (!item) {
      // Return basic info from URL if product fetch fails
      res.json({
        shopId: parsed.shopId,
        itemId: parsed.itemId,
        productTitle: null,
        productImage: null,
        productPrice: null,
        shopName: null,
        cashbackPercent: SHOPEE_CASHBACK_DEFAULT,
        originalUrl: url,
        available: false,
      });
      return;
    }

    const priceRaw = item.price_min || item.price;
    const price = priceRaw ? Math.round(priceRaw / 100000) : null;
    const imageCode = Array.isArray(item.images) ? item.images[0] : item.image;
    const imageUrl = imageCode ? `${SHOPEE_IMG_CDN}${imageCode}` : null;
    const rating = item.item_rating?.rating_star ?? null;
    const sold = item.historical_sold ?? item.sold ?? 0;

    res.json({
      shopId: parsed.shopId,
      itemId: parsed.itemId,
      productTitle: item.name ?? null,
      productImage: imageUrl,
      productPrice: price,
      shopName: item.shop_name ?? null,
      rating: rating ? Math.round(rating * 10) / 10 : null,
      totalSold: sold,
      cashbackPercent: SHOPEE_CASHBACK_DEFAULT,
      cashbackAmount: price ? Math.round(price * SHOPEE_CASHBACK_DEFAULT / 100) : null,
      originalUrl: url,
      available: true,
    });
  } catch (err) {
    logger.warn({ err, shopId: parsed.shopId, itemId: parsed.itemId }, "Shopee API fetch failed");
    res.json({
      shopId: parsed.shopId,
      itemId: parsed.itemId,
      productTitle: null,
      productImage: null,
      productPrice: null,
      shopName: null,
      cashbackPercent: SHOPEE_CASHBACK_DEFAULT,
      originalUrl: url,
      available: false,
    });
  }
});

// POST /api/affiliate/links — save and generate tracking link
router.post("/links", requireAuth, async (req: AuthRequest, res) => {
  const { url, productTitle, productImage, productPrice, shopName, shopId, itemId, cashbackPercent } = req.body;

  if (!url) {
    res.status(400).json({ message: "Thiếu URL gốc" });
    return;
  }

  const trackingCode = randomBytes(6).toString("hex");

  const [link] = await db.insert(affiliateLinksTable).values({
    userId: req.userId!,
    trackingCode,
    originalUrl: url,
    shopId: shopId ?? null,
    itemId: itemId ?? null,
    productTitle: productTitle ?? null,
    productImage: productImage ?? null,
    productPrice: productPrice ? String(productPrice) : null,
    shopName: shopName ?? null,
    cashbackPercent: String(cashbackPercent ?? SHOPEE_CASHBACK_DEFAULT),
  }).returning();

  res.status(201).json(formatLink(link));
});

// GET /api/affiliate/links — list user's links
router.get("/links", requireAuth, async (req: AuthRequest, res) => {
  const links = await db.select().from(affiliateLinksTable)
    .where(eq(affiliateLinksTable.userId, req.userId!))
    .orderBy(desc(affiliateLinksTable.createdAt));

  res.json(links.map(formatLink));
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

  res.redirect(302, link.originalUrl);
});

function formatLink(link: typeof affiliateLinksTable.$inferSelect) {
  return {
    id: link.id,
    userId: link.userId,
    trackingCode: link.trackingCode,
    originalUrl: link.originalUrl,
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
