import { Router } from "express";
import { db, savedProductsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router = Router();

const PLATFORM_RATES: Record<string, number> = { shopee: 12, lazada: 10, tiktok: 9, unknown: 8 };

function detectPlatform(url: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes("shopee")) return "shopee";
    if (host.includes("lazada")) return "lazada";
    if (host.includes("tiktok")) return "tiktok";
    return "unknown";
  } catch { return "unknown"; }
}

function parseShopeeIds(rawUrl: string): { shopId: string; itemId: string } | null {
  try {
    const url = new URL(rawUrl);
    const m1 = url.pathname.match(/[.-]i\.(\d+)\.(\d+)/);
    if (m1) return { shopId: m1[1], itemId: m1[2] };
    const m2 = url.pathname.match(/\/shop\/(\d+)\/product\/(\d+)/);
    if (m2) return { shopId: m2[1], itemId: m2[2] };
    const parts = url.pathname.replace(/^\//, "").split("/");
    if (parts.length >= 2 && /^\d+$/.test(parts[parts.length - 2]) && /^\d+$/.test(parts[parts.length - 1]))
      return { shopId: parts[parts.length - 2], itemId: parts[parts.length - 1] };
    return null;
  } catch { return null; }
}

async function fetchShopeeProductMeta(shopId: string, itemId: string) {
  try {
    const res = await fetch(`https://shopee.vn/api/v4/item/get?itemid=${itemId}&shopid=${shopId}`, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Referer": "https://shopee.vn/", "Accept": "application/json",
        "Accept-Language": "vi-VN,vi;q=0.9", "x-api-source": "pc",
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const item = data?.data?.item;
    if (!item) return null;
    const img = item.image ? `https://down-vn.img.susercontent.com/file/${item.image}` : null;
    const price = item.price ? item.price / 100000 : null;
    return { title: item.name ?? null, imageUrl: img, price: price ? String(price) : null, shopName: item.shop_name ?? null };
  } catch { return null; }
}

async function tryFetchOgMeta(url: string): Promise<{ title: string | null; imageUrl: string | null } | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; bot/1.0)", "Accept": "text/html" },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const html = await res.text();
    const ogTitle = html.match(/<meta[^>]*property=['""]og:title['""][^>]*content=['""]([^'"]*)['""]/) ??
      html.match(/<meta[^>]*content=['""]([^'"]*)['""][^>]*property=['""]og:title['""]/) ;
    const ogImage = html.match(/<meta[^>]*property=['""]og:image['""][^>]*content=['""]([^'"]*)['""]/) ??
      html.match(/<meta[^>]*content=['""]([^'"]*)['""][^>]*property=['""]og:image['""]/) ;
    return {
      title: ogTitle?.[1] ?? null,
      imageUrl: ogImage?.[1] ?? null,
    };
  } catch { return null; }
}

// ── GET /api/wishlist ─────────────────────────────────────────────
router.get("/", requireAuth, async (req: AuthRequest, res) => {
  try {
    const items = await db.select().from(savedProductsTable)
      .where(eq(savedProductsTable.userId, req.userId!))
      .orderBy(desc(savedProductsTable.createdAt));
    res.json(items);
  } catch (err) {
    logger.error({ err }, "Failed to list wishlist");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// ── POST /api/wishlist ────────────────────────────────────────────
router.post("/", requireAuth, async (req: AuthRequest, res) => {
  const { url, notes, tag } = req.body;
  if (!url || typeof url !== "string") return res.status(400).json({ message: "URL không hợp lệ" });

  const platform = detectPlatform(url);
  const cashbackPercent = String(PLATFORM_RATES[platform] ?? 8);

  let meta: { title?: string | null; imageUrl?: string | null; price?: string | null } = {};

  try {
    if (platform === "shopee") {
      const ids = parseShopeeIds(url);
      if (ids) {
        const shopee = await fetchShopeeProductMeta(ids.shopId, ids.itemId);
        if (shopee) meta = shopee;
      }
    }
    if (!meta.title) {
      const og = await tryFetchOgMeta(url);
      if (og) { meta.title = og.title; meta.imageUrl = meta.imageUrl ?? og.imageUrl; }
    }
  } catch { /* ignore meta errors */ }

  try {
    const [created] = await db.insert(savedProductsTable).values({
      userId: req.userId!,
      url,
      title: meta.title ?? null,
      imageUrl: meta.imageUrl ?? null,
      price: meta.price ?? null,
      platform,
      cashbackPercent,
      notes: notes ?? null,
      tag: tag ?? null,
    }).returning();
    res.status(201).json(created);
  } catch (err) {
    logger.error({ err }, "Failed to add wishlist item");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// ── PATCH /api/wishlist/:id ───────────────────────────────────────
router.patch("/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  try {
    const [existing] = await db.select().from(savedProductsTable)
      .where(and(eq(savedProductsTable.id, id), eq(savedProductsTable.userId, req.userId!)));
    if (!existing) return res.status(404).json({ message: "Không tìm thấy" });

    const { notes, tag, isPurchased, title } = req.body;
    const [updated] = await db.update(savedProductsTable).set({
      notes: notes !== undefined ? notes : existing.notes,
      tag: tag !== undefined ? tag : existing.tag,
      isPurchased: isPurchased !== undefined ? isPurchased : existing.isPurchased,
      title: title !== undefined ? title : existing.title,
      updatedAt: new Date(),
    }).where(eq(savedProductsTable.id, id)).returning();
    res.json(updated);
  } catch (err) {
    logger.error({ err }, "Failed to update wishlist item");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// ── DELETE /api/wishlist/:id ──────────────────────────────────────
router.delete("/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  try {
    const [existing] = await db.select({ id: savedProductsTable.id }).from(savedProductsTable)
      .where(and(eq(savedProductsTable.id, id), eq(savedProductsTable.userId, req.userId!)));
    if (!existing) return res.status(404).json({ message: "Không tìm thấy" });
    await db.delete(savedProductsTable).where(eq(savedProductsTable.id, id));
    res.status(204).send();
  } catch (err) {
    logger.error({ err }, "Failed to delete wishlist item");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

export default router;
