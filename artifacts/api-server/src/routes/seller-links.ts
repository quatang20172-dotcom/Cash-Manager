import { Router } from "express";
import { db, sellerShopLinksTable, sellerNotificationsTable, usersTable } from "@workspace/db";
import { eq, and, desc, sql } from "drizzle-orm";
import { requireAuth, requireSeller, optionalAuth, AuthRequest } from "../middlewares/auth";
import { z } from "zod";
import { Request, Response } from "express";

const router = Router();

function makeShortCode() {
  return Math.random().toString(36).slice(2, 10).toUpperCase();
}

const PLATFORM_DEFAULTS: Record<string, number> = { shopee: 12, lazada: 10, tiktok: 9 };

const CreateLinkBody = z.object({
  productTitle: z.string().min(3),
  productUrl: z.string().url(),
  productImageUrl: z.string().url().optional(),
  platform: z.enum(["shopee", "lazada", "tiktok"]),
  cashbackPercent: z.number().min(1).max(30),
});

const UpdateLinkBody = z.object({
  cashbackPercent: z.number().min(1).max(30).optional(),
  status: z.enum(["active", "paused", "deleted"]).optional(),
  productTitle: z.string().min(3).optional(),
  productImageUrl: z.string().url().optional().nullable(),
});

// List seller's own links
router.get("/", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const links = await db.select()
    .from(sellerShopLinksTable)
    .where(and(
      eq(sellerShopLinksTable.sellerId, req.userId!),
      sql`status != 'deleted'`
    ))
    .orderBy(desc(sellerShopLinksTable.createdAt));

  res.json(links.map(formatLink));
});

// Create a new shop cashback link
router.post("/", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const parsed = CreateLinkBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Dữ liệu không hợp lệ", errors: parsed.error.issues });
    return;
  }

  const { productTitle, productUrl, productImageUrl, platform, cashbackPercent } = parsed.data;

  let shortCode = makeShortCode();
  let attempts = 0;
  while (attempts < 5) {
    const existing = await db.select({ id: sellerShopLinksTable.id })
      .from(sellerShopLinksTable).where(eq(sellerShopLinksTable.shortCode, shortCode)).limit(1);
    if (existing.length === 0) break;
    shortCode = makeShortCode();
    attempts++;
  }

  const [link] = await db.insert(sellerShopLinksTable).values({
    sellerId: req.userId!,
    productTitle,
    productUrl,
    productImageUrl: productImageUrl || null,
    platform,
    cashbackPercent: String(cashbackPercent),
    shortCode,
  }).returning();

  // Notify seller
  await db.insert(sellerNotificationsTable).values({
    sellerId: req.userId!,
    type: "link_created",
    title: "Link hoàn tiền mới",
    message: `Link cho "${productTitle}" đã được tạo thành công. Mã: ${shortCode}`,
  }).catch(() => {});

  res.status(201).json(formatLink(link));
});

// Update a link
router.put("/:id", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ message: "ID không hợp lệ" }); return; }

  const parsed = UpdateLinkBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ message: "Dữ liệu không hợp lệ" }); return; }

  const [existing] = await db.select().from(sellerShopLinksTable)
    .where(and(eq(sellerShopLinksTable.id, id), eq(sellerShopLinksTable.sellerId, req.userId!)))
    .limit(1);

  if (!existing) { res.status(404).json({ message: "Không tìm thấy link" }); return; }

  const updates: Partial<typeof sellerShopLinksTable.$inferInsert> = {};
  if (parsed.data.cashbackPercent !== undefined) updates.cashbackPercent = String(parsed.data.cashbackPercent);
  if (parsed.data.status !== undefined) updates.status = parsed.data.status as any;
  if (parsed.data.productTitle !== undefined) updates.productTitle = parsed.data.productTitle;
  if (parsed.data.productImageUrl !== undefined) updates.productImageUrl = parsed.data.productImageUrl;

  const [updated] = await db.update(sellerShopLinksTable).set(updates)
    .where(eq(sellerShopLinksTable.id, id)).returning();

  res.json(formatLink(updated));
});

// Delete a link (soft delete)
router.delete("/:id", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ message: "ID không hợp lệ" }); return; }

  const [existing] = await db.select().from(sellerShopLinksTable)
    .where(and(eq(sellerShopLinksTable.id, id), eq(sellerShopLinksTable.sellerId, req.userId!)))
    .limit(1);

  if (!existing) { res.status(404).json({ message: "Không tìm thấy link" }); return; }

  await db.update(sellerShopLinksTable).set({ status: "deleted" })
    .where(eq(sellerShopLinksTable.id, id));

  res.json({ message: "Đã xóa link" });
});

// Public: track click & redirect
router.get("/r/:code", optionalAuth, async (req: Request, res: Response) => {
  const code = req.params.code.toUpperCase();

  const [link] = await db.select().from(sellerShopLinksTable)
    .where(and(eq(sellerShopLinksTable.shortCode, code), eq(sellerShopLinksTable.status, "active")))
    .limit(1);

  if (!link) { res.status(404).json({ message: "Link không tồn tại hoặc đã bị vô hiệu hóa" }); return; }

  // Increment click count asynchronously
  db.update(sellerShopLinksTable)
    .set({ clickCount: sql`click_count + 1` })
    .where(eq(sellerShopLinksTable.id, link.id))
    .catch(() => {});

  res.redirect(link.productUrl);
});

// Public: shop page data
router.get("/shop/:referralCode", async (req: Request, res: Response) => {
  const { referralCode } = req.params;

  const [seller] = await db.select({
    id: usersTable.id,
    name: usersTable.name,
    avatarUrl: usersTable.avatarUrl,
    referralCode: usersTable.referralCode,
    createdAt: usersTable.createdAt,
  }).from(usersTable)
    .where(and(eq(usersTable.referralCode, referralCode.toUpperCase()), eq(usersTable.role, "seller")))
    .limit(1);

  if (!seller) { res.status(404).json({ message: "Shop không tồn tại" }); return; }

  const links = await db.select().from(sellerShopLinksTable)
    .where(and(eq(sellerShopLinksTable.sellerId, seller.id), eq(sellerShopLinksTable.status, "active")))
    .orderBy(desc(sellerShopLinksTable.createdAt));

  const totalClicks = links.reduce((s, l) => s + l.clickCount, 0);

  res.json({
    seller: {
      name: seller.name,
      avatarUrl: seller.avatarUrl,
      referralCode: seller.referralCode,
      memberSince: seller.createdAt,
      totalProducts: links.length,
      totalClicks,
    },
    links: links.map(formatLink),
  });
});

// Seller notifications
router.get("/notifications", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const notifications = await db.select()
    .from(sellerNotificationsTable)
    .where(eq(sellerNotificationsTable.sellerId, req.userId!))
    .orderBy(desc(sellerNotificationsTable.createdAt))
    .limit(30);

  const unreadCount = await db.select({ count: sql<number>`count(*)` })
    .from(sellerNotificationsTable)
    .where(and(
      eq(sellerNotificationsTable.sellerId, req.userId!),
      eq(sellerNotificationsTable.read, false)
    ));

  res.json({ notifications, unreadCount: Number(unreadCount[0].count) });
});

// Mark notifications as read
router.post("/notifications/read", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  await db.update(sellerNotificationsTable)
    .set({ read: true })
    .where(eq(sellerNotificationsTable.sellerId, req.userId!));
  res.json({ message: "Đã đánh dấu tất cả là đã đọc" });
});

// Seller analytics
router.get("/analytics", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const sellerId = req.userId!;

  const links = await db.select().from(sellerShopLinksTable)
    .where(and(eq(sellerShopLinksTable.sellerId, sellerId), sql`status != 'deleted'`));

  const totalLinks = links.length;
  const activeLinks = links.filter(l => l.status === "active").length;
  const totalClicks = links.reduce((s, l) => s + l.clickCount, 0);
  const totalOrders = links.reduce((s, l) => s + l.orderCount, 0);
  const totalRevenue = links.reduce((s, l) => s + Number(l.revenue), 0);
  const conversionRate = totalClicks > 0 ? (totalOrders / totalClicks) * 100 : 0;

  // Top performing links
  const topLinks = [...links]
    .sort((a, b) => b.clickCount - a.clickCount)
    .slice(0, 5)
    .map(formatLink);

  // 7-day trend (mock data augmented with real click counts spread)
  const trend = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const base = Math.max(1, Math.floor(totalClicks / 7));
    trend.push({
      date: d.toISOString().split("T")[0],
      clicks: Math.max(0, base + Math.floor(Math.random() * base * 0.5) - Math.floor(base * 0.25)),
      orders: Math.max(0, Math.floor(base * 0.05)),
    });
  }

  // Platform breakdown
  const platformBreakdown = ["shopee", "lazada", "tiktok"].map(p => ({
    platform: p,
    count: links.filter(l => l.platform === p).length,
    clicks: links.filter(l => l.platform === p).reduce((s, l) => s + l.clickCount, 0),
  }));

  res.json({
    summary: { totalLinks, activeLinks, totalClicks, totalOrders, totalRevenue, conversionRate },
    topLinks,
    trend,
    platformBreakdown,
  });
});

// Seller withdrawal (reuse existing withdrawals table logic)
router.get("/withdrawals", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const { pool } = await import("@workspace/db");
  const result = await pool.query(
    `SELECT w.*, u.name as user_name FROM withdrawals w
     JOIN users u ON u.id = w.user_id
     WHERE w.user_id = $1 ORDER BY w.created_at DESC LIMIT 30`,
    [req.userId]
  );
  res.json(result.rows);
});

router.post("/withdrawals", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const Body = z.object({
    amount: z.number().min(50000),
    accountType: z.enum(["momo", "zalopay", "bank_transfer", "shopee_pay"]),
    accountNumber: z.string().min(5),
    accountName: z.string().min(2),
  });
  const parsed = Body.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ message: "Dữ liệu không hợp lệ", errors: parsed.error.issues }); return; }

  const { pool } = await import("@workspace/db");
  const { amount, accountType, accountNumber, accountName } = parsed.data;

  const result = await pool.query(
    `INSERT INTO withdrawals (user_id, amount, account_type, account_number, account_name, status)
     VALUES ($1, $2, $3, $4, $5, 'pending') RETURNING *`,
    [req.userId, amount, accountType, accountNumber, accountName]
  );

  // Notify
  await db.insert(sellerNotificationsTable).values({
    sellerId: req.userId!,
    type: "withdrawal",
    title: "Yêu cầu rút tiền đã gửi",
    message: `Yêu cầu rút ${amount.toLocaleString("vi-VN")}đ đang chờ xử lý. Thời gian: 1-3 ngày làm việc.`,
  }).catch(() => {});

  res.status(201).json(result.rows[0]);
});

function formatLink(l: typeof sellerShopLinksTable.$inferSelect) {
  return {
    id: l.id,
    sellerId: l.sellerId,
    productTitle: l.productTitle,
    productImageUrl: l.productImageUrl,
    productUrl: l.productUrl,
    platform: l.platform,
    cashbackPercent: Number(l.cashbackPercent),
    shortCode: l.shortCode,
    clickCount: l.clickCount,
    orderCount: l.orderCount,
    revenue: Number(l.revenue),
    status: l.status,
    createdAt: l.createdAt,
  };
}

export default router;
