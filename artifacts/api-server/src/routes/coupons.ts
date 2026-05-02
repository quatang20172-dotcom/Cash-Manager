import { Router } from "express";
import { db, couponsTable, affiliateLinksTable, usersTable } from "@workspace/db";
import { eq, desc, and, sql } from "drizzle-orm";
import { randomBytes } from "crypto";
import { optionalAuth, AuthRequest } from "../middlewares/auth";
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

export default router;
