import { Router } from "express";
import { db, curatedProductsTable, affiliateLinksTable } from "@workspace/db";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { z } from "zod";
import { requireAuth, optionalAuth, AuthRequest } from "../middlewares/auth";
import { Response } from "express";
import { convertShopeeLink } from "../lib/vnsi-affiliate";

const router = Router();

function requireAdmin(req: AuthRequest, res: Response, next: any) {
  if (req.userRole !== "admin") {
    res.status(403).json({ message: "Chỉ admin mới có quyền truy cập" });
    return;
  }
  next();
}

const PLATFORM_DOMAINS: Record<string, string[]> = {
  shopee: ["shopee.vn", "shopee.sg", "shopee.co.id", "shopee.com.my", "shopee.com.ph", "shopee.co.th", "shopee.tw", "shp.ee", "sh.shopee.vn", "s.shopee.vn"],
  lazada: ["lazada.vn", "lazada.sg", "lazada.com.my", "lazada.co.id", "lazada.co.th", "lazada.com.ph", "s.lazada.vn", "s.lazada.com.my", "s.lazada.co.th", "s.lazada.com.ph", "pages.lazada.vn"],
  tiktok: ["tiktok.com", "www.tiktok.com", "m.tiktok.com", "vt.tiktok.com", "vm.tiktok.com", "shop.tiktok.com"],
};

function detectPlatform(url: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    for (const [p, domains] of Object.entries(PLATFORM_DOMAINS)) {
      if (domains.some(d => host === d || host.endsWith("." + d))) return p;
    }
    return "unknown";
  } catch { return "unknown"; }
}

const ProductBody = z.object({
  title: z.string().min(3).max(200),
  description: z.string().max(2000).optional().nullable(),
  imageUrl: z.string().url().optional().nullable(),
  originalUrl: z.string().url(),
  affiliateUrl: z.string().url().optional().nullable(),
  platform: z.string().optional(),
  category: z.string().max(100).optional().nullable(),
  price: z.number().nonnegative().max(1_000_000_000).optional().nullable(),
  originalPrice: z.number().nonnegative().max(1_000_000_000).optional().nullable(),
  cashbackPercent: z.number().min(0).max(100).optional(),
  badge: z.string().max(20).optional().nullable(),
  shopName: z.string().max(120).optional().nullable(),
  rating: z.number().min(0).max(5).optional().nullable(),
  soldCount: z.number().int().nonnegative().optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

// ─────────────────────────────────────────────────────────────────────────────
// PUBLIC
// ─────────────────────────────────────────────────────────────────────────────

// List active products (public). Filters: ?category, ?platform, ?featured=1, ?q (search), ?limit
router.get("/", async (req, res) => {
  const category = typeof req.query.category === "string" ? req.query.category : undefined;
  const platform = typeof req.query.platform === "string" ? req.query.platform : undefined;
  const featured = req.query.featured === "1" || req.query.featured === "true";
  const q = typeof req.query.q === "string" ? req.query.q.trim() : undefined;
  const limit = Math.min(100, parseInt(String(req.query.limit ?? "60")) || 60);

  const conds = [eq(curatedProductsTable.isActive, true)];
  if (category) conds.push(eq(curatedProductsTable.category, category));
  if (platform) conds.push(eq(curatedProductsTable.platform, platform));
  if (featured) conds.push(eq(curatedProductsTable.isFeatured, true));
  if (q) {
    const like = `%${q}%`;
    const search = or(
      ilike(curatedProductsTable.title, like),
      ilike(curatedProductsTable.description, like),
      ilike(curatedProductsTable.shopName, like),
    );
    if (search) conds.push(search);
  }

  const items = await db.select().from(curatedProductsTable)
    .where(and(...conds))
    .orderBy(desc(curatedProductsTable.isFeatured), desc(curatedProductsTable.sortOrder), desc(curatedProductsTable.createdAt))
    .limit(limit);
  res.json(items);
});

// Distinct categories of active products
router.get("/categories", async (_req, res) => {
  const rows = await db.selectDistinct({ category: curatedProductsTable.category })
    .from(curatedProductsTable)
    .where(eq(curatedProductsTable.isActive, true));
  res.json(rows.map(r => r.category).filter((c): c is string => !!c).sort());
});

// Detail (public) — also bumps view count
router.get("/:id", async (req, res) => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(400).json({ message: "ID không hợp lệ" }); return; }
  const [item] = await db.select().from(curatedProductsTable)
    .where(and(eq(curatedProductsTable.id, id), eq(curatedProductsTable.isActive, true))).limit(1);
  if (!item) { res.status(404).json({ message: "Không tìm thấy sản phẩm" }); return; }
  // fire-and-forget view bump
  db.update(curatedProductsTable)
    .set({ viewCount: sql`${curatedProductsTable.viewCount} + 1` })
    .where(eq(curatedProductsTable.id, id))
    .catch(() => {});
  res.json(item);
});

// Track click on "Mua ngay" — increments counter, returns affiliate destination
router.post("/:id/click", async (req, res) => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(400).json({ message: "ID không hợp lệ" }); return; }
  const [item] = await db.select().from(curatedProductsTable)
    .where(and(eq(curatedProductsTable.id, id), eq(curatedProductsTable.isActive, true))).limit(1);
  if (!item) { res.status(404).json({ message: "Không tìm thấy sản phẩm" }); return; }
  await db.update(curatedProductsTable)
    .set({ clickCount: sql`${curatedProductsTable.clickCount} + 1` })
    .where(eq(curatedProductsTable.id, id));

  if (item.affiliateUrl) {
    res.json({ url: item.affiliateUrl });
    return;
  }

  if (item.platform === "shopee") {
    const result = await convertShopeeLink(item.originalUrl, ["scmmo-product"]).catch(() => null);
    if (result?.shortLink) {
      db.update(curatedProductsTable)
        .set({ affiliateUrl: result.shortLink })
        .where(eq(curatedProductsTable.id, id))
        .catch(() => {});
      res.json({ url: result.shortLink });
      return;
    }
  }

  res.json({ url: item.originalUrl });
});

// Generate an affiliate tracking link from a curated product (auth optional — guests pass phone)
const GenLinkBody = z.object({ phone: z.string().min(8).max(20).optional() });
router.post("/:id/affiliate-link", optionalAuth, async (req: AuthRequest, res: Response) => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(400).json({ message: "ID không hợp lệ" }); return; }
  const parsed = GenLinkBody.safeParse(req.body ?? {});
  if (!parsed.success) { res.status(400).json({ message: "Dữ liệu không hợp lệ" }); return; }
  const phone = parsed.data.phone;
  if (!req.userId && !phone) { res.status(400).json({ message: "Cần đăng nhập hoặc cung cấp SĐT" }); return; }

  const [product] = await db.select().from(curatedProductsTable)
    .where(and(eq(curatedProductsTable.id, id), eq(curatedProductsTable.isActive, true))).limit(1);
  if (!product) { res.status(404).json({ message: "Không tìm thấy sản phẩm" }); return; }

  let affiliateUrl: string | null = product.affiliateUrl ?? null;
  if (!affiliateUrl && product.platform === "shopee") {
    const subId = req.userId ? `u${req.userId}` : phone ? `p${phone.replace(/\D/g, "").slice(-8)}` : "anon";
    const result = await convertShopeeLink(product.originalUrl, [subId]).catch(() => null);
    if (result?.shortLink) {
      affiliateUrl = result.shortLink;
      db.update(curatedProductsTable)
        .set({ affiliateUrl: result.shortLink })
        .where(eq(curatedProductsTable.id, id))
        .catch(() => {});
    }
  }

  const trackingCode = Math.random().toString(36).slice(2, 10).toUpperCase();
  const [link] = await db.insert(affiliateLinksTable).values({
    userId: req.userId ?? null,
    phone: phone ?? null,
    trackingCode,
    originalUrl: product.originalUrl,
    affiliateUrl,
    productTitle: product.title,
    productImage: product.imageUrl,
    productPrice: product.price,
    shopName: product.shopName,
    cashbackPercent: product.cashbackPercent,
    isActive: true,
  }).returning();

  await db.update(curatedProductsTable)
    .set({ clickCount: sql`${curatedProductsTable.clickCount} + 1` })
    .where(eq(curatedProductsTable.id, id));

  res.status(201).json({
    ...link,
    affiliateUrl: affiliateUrl ?? null,
    platform: product.platform,
    cashbackAmount: product.price ? Math.round(Number(product.price) * Number(product.cashbackPercent) / 100) : null,
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN
// ─────────────────────────────────────────────────────────────────────────────

router.get("/admin/all", requireAuth, requireAdmin, async (_req, res) => {
  const items = await db.select().from(curatedProductsTable)
    .orderBy(desc(curatedProductsTable.isFeatured), desc(curatedProductsTable.sortOrder), desc(curatedProductsTable.createdAt));
  res.json(items);
});

router.post("/admin", requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = ProductBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ message: "Dữ liệu không hợp lệ", errors: parsed.error.issues }); return; }
  const d = parsed.data;
  const platform = d.platform || detectPlatform(d.originalUrl);
  let affiliateUrl = d.affiliateUrl ?? null;
  if (!affiliateUrl && platform === "shopee") {
    const result = await convertShopeeLink(d.originalUrl, ["scmmo-admin"]).catch(() => null);
    if (result?.shortLink) affiliateUrl = result.shortLink;
  }

  const [created] = await db.insert(curatedProductsTable).values({
    title: d.title,
    description: d.description ?? null,
    imageUrl: d.imageUrl ?? null,
    originalUrl: d.originalUrl,
    affiliateUrl,
    platform,
    category: d.category ?? null,
    price: d.price != null ? String(d.price) : null,
    originalPrice: d.originalPrice != null ? String(d.originalPrice) : null,
    cashbackPercent: d.cashbackPercent != null ? String(d.cashbackPercent) : "12",
    badge: d.badge ?? null,
    shopName: d.shopName ?? null,
    rating: d.rating != null ? String(d.rating) : null,
    soldCount: d.soldCount ?? 0,
    isFeatured: d.isFeatured ?? false,
    isActive: d.isActive ?? true,
    sortOrder: d.sortOrder ?? 0,
    createdBy: req.userId!,
  }).returning();
  res.status(201).json(created);
});

router.put("/admin/:id", requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(400).json({ message: "ID không hợp lệ" }); return; }
  const parsed = ProductBody.partial().safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ message: "Dữ liệu không hợp lệ", errors: parsed.error.issues }); return; }
  const d = parsed.data;
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (d.title !== undefined) updates.title = d.title;
  if (d.description !== undefined) updates.description = d.description;
  if (d.imageUrl !== undefined) updates.imageUrl = d.imageUrl;
  if (d.originalUrl !== undefined) {
    updates.originalUrl = d.originalUrl;
    if (d.platform === undefined) updates.platform = detectPlatform(d.originalUrl);
  }
  if (d.affiliateUrl !== undefined) updates.affiliateUrl = d.affiliateUrl;
  if (d.platform !== undefined) updates.platform = d.platform;
  if (d.category !== undefined) updates.category = d.category;
  if (d.price !== undefined) updates.price = d.price != null ? String(d.price) : null;
  if (d.originalPrice !== undefined) updates.originalPrice = d.originalPrice != null ? String(d.originalPrice) : null;
  if (d.cashbackPercent !== undefined) updates.cashbackPercent = String(d.cashbackPercent);
  if (d.badge !== undefined) updates.badge = d.badge;
  if (d.shopName !== undefined) updates.shopName = d.shopName;
  if (d.rating !== undefined) updates.rating = d.rating != null ? String(d.rating) : null;
  if (d.soldCount !== undefined) updates.soldCount = d.soldCount;
  if (d.isFeatured !== undefined) updates.isFeatured = d.isFeatured;
  if (d.isActive !== undefined) updates.isActive = d.isActive;
  if (d.sortOrder !== undefined) updates.sortOrder = d.sortOrder;

  const [updated] = await db.update(curatedProductsTable).set(updates)
    .where(eq(curatedProductsTable.id, id)).returning();
  if (!updated) { res.status(404).json({ message: "Không tìm thấy" }); return; }
  res.json(updated);
});

router.delete("/admin/:id", requireAuth, requireAdmin, async (req, res) => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(400).json({ message: "ID không hợp lệ" }); return; }
  const result = await db.delete(curatedProductsTable)
    .where(eq(curatedProductsTable.id, id)).returning({ id: curatedProductsTable.id });
  if (result.length === 0) { res.status(404).json({ message: "Không tìm thấy" }); return; }
  res.json({ message: "Đã xoá" });
});

export default router;
