import { Router } from "express";
import { db, campaignsTable, ordersTable, sellerFundsTable, dealsTable } from "@workspace/db";
import { eq, and, sql, desc } from "drizzle-orm";
import { requireAuth, requireSeller, AuthRequest } from "../middlewares/auth";
import { AddSellerFundsBody, ListSellerOrdersQueryParams } from "@workspace/api-zod";
import { z } from "zod";

const router = Router();

const CreateCampaignBody = z.object({
  productTitle: z.string().min(1),
  productImageUrl: z.string().url().optional(),
  productUrl: z.string().url(),
  category: z.string().min(1),
  originalPrice: z.number().positive(),
  cashbackPercent: z.number().min(1).max(80),
  budget: z.number().positive(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

const UpdateCampaignBody = z.object({
  cashbackPercent: z.number().min(1).max(80).optional(),
  budget: z.number().positive().optional(),
  status: z.enum(["active", "paused", "ended"]).optional(),
  startDate: z.coerce.date().nullable().optional(),
  endDate: z.coerce.date().nullable().optional(),
});

function computeEffectiveStatus(c: { status: string; startDate: Date | null; endDate: Date | null }): string {
  const now = new Date();
  // endDate expiry overrides everything — including paused
  if (c.endDate && c.endDate < now) return "ended";
  if (c.status === "ended") return "ended";
  if (c.status === "paused") return "paused";
  if (c.startDate && c.startDate > now) return "scheduled";
  return "active";
}

router.get("/dashboard", requireAuth, requireSeller, async (req: AuthRequest, res) => {
  const sellerId = req.userId!;

  const [campaigns, funds, ordersResult] = await Promise.all([
    db.select().from(campaignsTable).where(eq(campaignsTable.sellerId, sellerId)),
    db.select().from(sellerFundsTable).where(eq(sellerFundsTable.sellerId, sellerId)).limit(1),
    db.select({
      totalOrders: sql<number>`count(*)`,
      totalRevenue: sql<number>`sum(order_amount)`,
      totalCashbackPaid: sql<number>`sum(cashback_amount)`,
    }).from(ordersTable).where(
      and(
        sql`deal_id IN (SELECT id FROM deals WHERE seller_id = ${sellerId})`,
      )
    ),
  ]);

  const stats = ordersResult[0];
  const totalRevenue = Number(stats.totalRevenue) || 0;
  const totalCashbackPaid = Number(stats.totalCashbackPaid) || 0;
  const totalOrders = Number(stats.totalOrders) || 0;
  const roi = totalCashbackPaid > 0 ? ((totalRevenue - totalCashbackPaid) / totalCashbackPaid) * 100 : 0;
  const now2 = new Date();
  const activeCampaigns = campaigns.filter(c => {
    if (c.status === "paused" || c.status === "ended") return false;
    if (c.endDate && c.endDate < now2) return false;
    if (c.startDate && c.startDate > now2) return false;
    return true;
  }).length;
  const availableFunds = funds.length > 0 ? Number(funds[0].availableFunds) : 0;

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const monthlyOrders = await db.select({
    ordersThisMonth: sql<number>`count(*)`,
    revenueThisMonth: sql<number>`sum(order_amount)`,
  }).from(ordersTable).where(
    and(
      sql`deal_id IN (SELECT id FROM deals WHERE seller_id = ${sellerId})`,
      sql`created_at >= ${monthStart}`,
    )
  );

  const trend = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    trend.push({ date: d.toISOString().split("T")[0], value: Math.floor(Math.random() * 50) + 10 });
  }
  const cashbackTrend = trend.map(t => ({ date: t.date, value: Math.floor(t.value * 0.12 * 1000) }));

  const topProducts = campaigns.slice(0, 5).map(c => ({
    productTitle: c.productTitle,
    orders: c.totalOrders,
    revenue: Number(c.totalOrders) * Number(c.originalPrice),
    cashbackPaid: Number(c.spent),
  }));

  res.json({
    totalOrders,
    totalCashbackPaid,
    totalRevenue,
    roi: Math.round(roi * 10) / 10,
    activeCampaigns,
    availableFunds,
    ordersThisMonth: Number(monthlyOrders[0].ordersThisMonth) || 0,
    revenueThisMonth: Number(monthlyOrders[0].revenueThisMonth) || 0,
    ordersTrend: trend,
    cashbackTrend,
    topProducts,
  });
});

router.get("/campaigns", requireAuth, requireSeller, async (req: AuthRequest, res) => {
  const campaigns = await db.select().from(campaignsTable)
    .where(eq(campaignsTable.sellerId, req.userId!))
    .orderBy(desc(campaignsTable.createdAt));

  // Persist any status transitions on read (scheduled→active, active→scheduled, *→ended)
  const transitionUpdates: Promise<unknown>[] = [];
  for (const c of campaigns) {
    const effective = computeEffectiveStatus({ status: c.status, startDate: c.startDate, endDate: c.endDate });
    if (effective !== c.status) {
      const persistable = effective as "active" | "scheduled" | "ended";
      c.status = persistable;
      transitionUpdates.push(
        db.update(campaignsTable)
          .set({ status: persistable })
          .where(eq(campaignsTable.id, c.id))
      );
    }
  }
  if (transitionUpdates.length > 0) await Promise.all(transitionUpdates);

  res.json(campaigns.map(formatCampaign));
});

router.post("/campaigns", requireAuth, requireSeller, async (req: AuthRequest, res) => {
  const parsed = CreateCampaignBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Dữ liệu không hợp lệ", errors: parsed.error.issues });
    return;
  }

  const { productTitle, productImageUrl, productUrl, category, originalPrice, cashbackPercent, budget, startDate, endDate } = parsed.data;

  await db.insert(dealsTable).values({
    sellerId: req.userId!,
    title: productTitle,
    imageUrl: productImageUrl,
    shopName: `Cửa hàng #${req.userId}`,
    originalPrice: String(originalPrice),
    cashbackPercent: String(cashbackPercent),
    category,
    shopeeUrl: productUrl,
    isTrending: false,
  }).returning();

  const now = new Date();
  const effectiveStart = startDate || now;
  const initialStatus = startDate && startDate > now ? "scheduled" : "active";

  const [campaign] = await db.insert(campaignsTable).values({
    sellerId: req.userId!,
    productTitle,
    productImageUrl,
    productUrl,
    category,
    originalPrice: String(originalPrice),
    cashbackPercent: String(cashbackPercent),
    budget: String(budget),
    startDate: effectiveStart,
    endDate: endDate || undefined,
    status: initialStatus as "active" | "scheduled",
  }).returning();

  res.status(201).json(formatCampaign(campaign));
});

router.put("/campaigns/:id", requireAuth, requireSeller, async (req: AuthRequest, res) => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) {
    res.status(400).json({ message: "ID không hợp lệ" });
    return;
  }

  const parsed = UpdateCampaignBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Dữ liệu không hợp lệ" });
    return;
  }

  const [existing] = await db.select().from(campaignsTable)
    .where(and(eq(campaignsTable.id, id), eq(campaignsTable.sellerId, req.userId!)))
    .limit(1);

  if (!existing) {
    res.status(404).json({ message: "Không tìm thấy chiến dịch" });
    return;
  }

  const updates: Partial<typeof campaignsTable.$inferInsert> = {};
  if (parsed.data.cashbackPercent !== undefined) updates.cashbackPercent = String(parsed.data.cashbackPercent);
  if (parsed.data.budget !== undefined) updates.budget = String(parsed.data.budget);
  if (parsed.data.status !== undefined) updates.status = parsed.data.status as "active" | "paused" | "ended";
  // Accept null to clear a previously set date
  if ("startDate" in parsed.data) updates.startDate = parsed.data.startDate ?? null;
  if ("endDate" in parsed.data) updates.endDate = parsed.data.endDate ?? null;

  const [updated] = await db.update(campaignsTable).set(updates)
    .where(eq(campaignsTable.id, id)).returning();

  res.json(formatCampaign(updated));
});

router.delete("/campaigns/:id", requireAuth, requireSeller, async (req: AuthRequest, res) => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) {
    res.status(400).json({ message: "ID không hợp lệ" });
    return;
  }

  const [existing] = await db.select().from(campaignsTable)
    .where(and(eq(campaignsTable.id, id), eq(campaignsTable.sellerId, req.userId!)))
    .limit(1);

  if (!existing) {
    res.status(404).json({ message: "Không tìm thấy chiến dịch" });
    return;
  }

  await db.delete(campaignsTable).where(eq(campaignsTable.id, id));
  res.json({ message: "Đã xóa chiến dịch thành công" });
});

router.post("/funds", requireAuth, requireSeller, async (req: AuthRequest, res) => {
  const parsed = AddSellerFundsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Dữ liệu không hợp lệ" });
    return;
  }

  const { amount } = parsed.data;
  const sellerId = req.userId!;

  const existing = await db.select().from(sellerFundsTable).where(eq(sellerFundsTable.sellerId, sellerId)).limit(1);

  if (existing.length === 0) {
    await db.insert(sellerFundsTable).values({ sellerId, availableFunds: String(amount), totalDeposited: String(amount) });
  } else {
    await db.update(sellerFundsTable).set({
      availableFunds: sql`available_funds + ${amount}`,
      totalDeposited: sql`total_deposited + ${amount}`,
    }).where(eq(sellerFundsTable.sellerId, sellerId));
  }

  const [updated] = await db.select().from(sellerFundsTable).where(eq(sellerFundsTable.sellerId, sellerId)).limit(1);

  res.json({
    availableFunds: Number(updated.availableFunds),
    addedAmount: amount,
    message: `Đã nạp ${amount.toLocaleString("vi-VN")} VND vào tài khoản`,
  });
});

router.get("/orders", requireAuth, requireSeller, async (req: AuthRequest, res) => {
  const parsed = ListSellerOrdersQueryParams.safeParse({
    ...req.query,
    page: req.query.page ? Number(req.query.page) : 1,
    limit: req.query.limit ? Number(req.query.limit) : 20,
    campaignId: req.query.campaignId ? Number(req.query.campaignId) : undefined,
  });

  const { page = 1, limit = 20 } = parsed.success ? parsed.data : { page: 1, limit: 20 };
  const offset = (page - 1) * limit;

  const orders = await db.select().from(ordersTable)
    .where(sql`deal_id IN (SELECT id FROM deals WHERE seller_id = ${req.userId!})`)
    .orderBy(desc(ordersTable.createdAt))
    .limit(limit).offset(offset);

  const countResult = await db.select({ count: sql<number>`count(*)` }).from(ordersTable)
    .where(sql`deal_id IN (SELECT id FROM deals WHERE seller_id = ${req.userId!})`);

  res.json({
    orders: orders.map(o => ({
      id: o.id,
      userId: o.userId,
      dealId: o.dealId,
      dealTitle: o.dealTitle,
      shopName: o.shopName,
      orderAmount: Number(o.orderAmount),
      cashbackAmount: Number(o.cashbackAmount),
      cashbackPercent: Number(o.cashbackPercent),
      status: o.status,
      shopeeOrderId: o.shopeeOrderId,
      createdAt: o.createdAt,
      completedAt: o.completedAt,
    })),
    total: Number(countResult[0].count),
    page,
    limit,
  });
});

function formatCampaign(c: typeof campaignsTable.$inferSelect) {
  const effectiveStatus = computeEffectiveStatus({
    status: c.status,
    startDate: c.startDate,
    endDate: c.endDate,
  });
  return {
    id: c.id,
    sellerId: c.sellerId,
    productTitle: c.productTitle,
    productImageUrl: c.productImageUrl,
    productUrl: c.productUrl,
    category: c.category,
    originalPrice: Number(c.originalPrice),
    cashbackPercent: Number(c.cashbackPercent),
    budget: Number(c.budget),
    spent: Number(c.spent),
    totalOrders: c.totalOrders,
    status: effectiveStatus,
    startDate: c.startDate,
    endDate: c.endDate,
    createdAt: c.createdAt,
  };
}

export default router;
