import { Router } from "express";
import { db, couponsTable, affiliateLinksTable, usersTable } from "@workspace/db";
import { eq, desc, and, sql } from "drizzle-orm";
import { randomBytes } from "crypto";
import { optionalAuth, requireAuth, AuthRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router = Router();

function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, "").replace(/^84/, "0");
}

function buildTrackingUrl(code: string, req: { headers: Record<string, string | string[] | undefined> }): string {
  const host = req.headers.host ?? "localhost";
  const proto = req.headers["x-forwarded-proto"] ?? "https";
  return `${proto}://${host}/api/affiliate/go/${code}`;
}

// GET /api/coupons — list active coupons
router.get("/", async (req, res) => {
  try {
    const { platform, category } = req.query as Record<string, string>;
    const conditions = [sql`${couponsTable.isActive} = true`];
    if (platform) conditions.push(eq(couponsTable.platform, platform));
    if (category && category !== "all") conditions.push(eq(couponsTable.category, category));

    const coupons = await db
      .select()
      .from(couponsTable)
      .where(and(...conditions))
      .orderBy(desc(couponsTable.isFeatured), desc(couponsTable.totalSold))
      .limit(50);

    res.json(coupons);
  } catch (err) {
    logger.error({ err }, "Failed to list coupons");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// GET /api/coupons/categories — distinct categories
router.get("/categories", async (_req, res) => {
  try {
    const rows = await db
      .selectDistinct({ category: couponsTable.category })
      .from(couponsTable)
      .where(sql`${couponsTable.isActive} = true AND ${couponsTable.category} IS NOT NULL`)
      .orderBy(couponsTable.category);
    res.json(["all", ...rows.map(r => r.category).filter(Boolean)]);
  } catch (err) {
    logger.error({ err }, "Failed to list coupon categories");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// POST /api/coupons/:id/link — generate affiliate tracking link for a coupon
router.post("/:id/link", optionalAuth, async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id, 10);
  const { phone } = req.body as { phone?: string };

  const [coupon] = await db.select().from(couponsTable).where(eq(couponsTable.id, id)).limit(1);
  if (!coupon || !coupon.isActive) {
    res.status(404).json({ message: "Coupon không tồn tại hoặc đã hết hạn" });
    return;
  }

  let resolvedUserId = req.userId ?? null;
  let resolvedPhone: string | null = phone ? normalizePhone(String(phone)) : null;

  if (!resolvedUserId && !resolvedPhone) {
    res.status(400).json({ message: "Vui lòng nhập số điện thoại để nhận tiền hoàn" });
    return;
  }

  if (resolvedPhone && (resolvedPhone.length !== 10 || !resolvedPhone.startsWith("0"))) {
    res.status(400).json({ message: "Số điện thoại không hợp lệ (10 chữ số VN)" });
    return;
  }

  // Link guest phone to account if exists
  if (resolvedPhone && !resolvedUserId) {
    const [phoneUser] = await db.select({ id: usersTable.id })
      .from(usersTable).where(eq(usersTable.phone, resolvedPhone)).limit(1);
    if (phoneUser) {
      resolvedUserId = phoneUser.id;
      resolvedPhone = null;
    }
  }

  // Check if this user/phone already has a link for this coupon (reuse)
  const existing = await db
    .select()
    .from(affiliateLinksTable)
    .where(
      resolvedUserId
        ? and(eq(affiliateLinksTable.userId, resolvedUserId), eq(affiliateLinksTable.originalUrl, coupon.shopeeUrl))
        : and(eq(affiliateLinksTable.phone, resolvedPhone!), eq(affiliateLinksTable.originalUrl, coupon.shopeeUrl))
    )
    .limit(1);

  let link;
  if (existing.length > 0) {
    link = existing[0];
  } else {
    const trackingCode = randomBytes(6).toString("hex");
    const [created] = await db.insert(affiliateLinksTable).values({
      userId: resolvedUserId,
      phone: resolvedUserId ? null : resolvedPhone,
      trackingCode,
      originalUrl: coupon.shopeeUrl,
      productTitle: coupon.productTitle ?? coupon.title,
      productImage: coupon.productImage,
      productPrice: coupon.productPrice ?? null,
      shopName: coupon.shopName,
      cashbackPercent: coupon.cashbackPercent,
    }).returning();
    link = created;

    // Increment coupon used_count
    await db.update(couponsTable)
      .set({ usedCount: sql`${couponsTable.usedCount} + 1` })
      .where(eq(couponsTable.id, id));
  }

  res.json({
    trackingCode: link.trackingCode,
    couponCode: coupon.code,
    productTitle: coupon.productTitle ?? coupon.title,
    productImage: coupon.productImage,
    productPrice: coupon.productPrice ? Number(coupon.productPrice) : null,
    originalPrice: coupon.originalPrice ? Number(coupon.originalPrice) : null,
    shopName: coupon.shopName,
    platform: coupon.platform,
    cashbackPercent: Number(coupon.cashbackPercent),
  });
});

// ─── Admin routes (require admin role) ────────────────────────────────────────

// GET /api/coupons/admin/all — all coupons for admin (incl. inactive)
router.get("/admin/all", requireAuth, async (req: AuthRequest, res) => {
  if (req.userRole !== "admin") { res.status(403).json({ message: "Forbidden" }); return; }
  try {
    const coupons = await db.select().from(couponsTable).orderBy(desc(couponsTable.createdAt));
    res.json(coupons);
  } catch (err) {
    logger.error({ err }, "Failed to list admin coupons");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// POST /api/coupons/admin — create coupon
router.post("/admin", requireAuth, async (req: AuthRequest, res) => {
  if (req.userRole !== "admin") { res.status(403).json({ message: "Forbidden" }); return; }
  try {
    const body = req.body;
    const [created] = await db.insert(couponsTable).values({
      code: body.code,
      title: body.title,
      description: body.description ?? null,
      shopName: body.shopName,
      platform: body.platform ?? "shopee",
      discountType: body.discountType ?? "percent",
      discountValue: String(body.discountValue),
      minOrderValue: body.minOrderValue ? String(body.minOrderValue) : null,
      maxDiscount: body.maxDiscount ? String(body.maxDiscount) : null,
      shopeeUrl: body.shopeeUrl,
      productTitle: body.productTitle ?? null,
      productImage: body.productImage ?? null,
      productPrice: body.productPrice ? String(body.productPrice) : null,
      originalPrice: body.originalPrice ? String(body.originalPrice) : null,
      cashbackPercent: String(body.cashbackPercent ?? 12),
      maxUses: body.maxUses ? Number(body.maxUses) : null,
      expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
      isActive: body.isActive !== false,
      isFeatured: body.isFeatured === true,
      category: body.category ?? null,
    }).returning();
    res.status(201).json(created);
  } catch (err: any) {
    if (err?.code === "23505") { res.status(400).json({ message: "Mã code đã tồn tại" }); return; }
    logger.error({ err }, "Failed to create coupon");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// PUT /api/coupons/admin/:id — update coupon
router.put("/admin/:id", requireAuth, async (req: AuthRequest, res) => {
  if (req.userRole !== "admin") { res.status(403).json({ message: "Forbidden" }); return; }
  const id = parseInt(req.params.id, 10);
  try {
    const body = req.body;
    const updates: Record<string, any> = {};
    if (body.code !== undefined) updates.code = body.code;
    if (body.title !== undefined) updates.title = body.title;
    if (body.description !== undefined) updates.description = body.description;
    if (body.shopName !== undefined) updates.shopName = body.shopName;
    if (body.platform !== undefined) updates.platform = body.platform;
    if (body.discountType !== undefined) updates.discountType = body.discountType;
    if (body.discountValue !== undefined) updates.discountValue = String(body.discountValue);
    if (body.minOrderValue !== undefined) updates.minOrderValue = body.minOrderValue ? String(body.minOrderValue) : null;
    if (body.maxDiscount !== undefined) updates.maxDiscount = body.maxDiscount ? String(body.maxDiscount) : null;
    if (body.shopeeUrl !== undefined) updates.shopeeUrl = body.shopeeUrl;
    if (body.productTitle !== undefined) updates.productTitle = body.productTitle;
    if (body.productImage !== undefined) updates.productImage = body.productImage;
    if (body.productPrice !== undefined) updates.productPrice = body.productPrice ? String(body.productPrice) : null;
    if (body.originalPrice !== undefined) updates.originalPrice = body.originalPrice ? String(body.originalPrice) : null;
    if (body.cashbackPercent !== undefined) updates.cashbackPercent = String(body.cashbackPercent);
    if (body.maxUses !== undefined) updates.maxUses = body.maxUses ? Number(body.maxUses) : null;
    if (body.expiresAt !== undefined) updates.expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;
    if (body.isActive !== undefined) updates.isActive = body.isActive;
    if (body.isFeatured !== undefined) updates.isFeatured = body.isFeatured;
    if (body.category !== undefined) updates.category = body.category;

    const [updated] = await db.update(couponsTable).set(updates).where(eq(couponsTable.id, id)).returning();
    if (!updated) { res.status(404).json({ message: "Không tìm thấy" }); return; }
    res.json(updated);
  } catch (err: any) {
    if (err?.code === "23505") { res.status(400).json({ message: "Mã code đã tồn tại" }); return; }
    logger.error({ err }, "Failed to update coupon");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// DELETE /api/coupons/admin/:id — delete coupon
router.delete("/admin/:id", requireAuth, async (req: AuthRequest, res) => {
  if (req.userRole !== "admin") { res.status(403).json({ message: "Forbidden" }); return; }
  const id = parseInt(req.params.id, 10);
  try {
    await db.delete(couponsTable).where(eq(couponsTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    logger.error({ err }, "Failed to delete coupon");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

export default router;
