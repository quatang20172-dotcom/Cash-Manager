import { Router } from "express";
import { db, ordersTable, dealsTable, walletsTable, transactionsTable } from "@workspace/db";
import { eq, and, sql, desc } from "drizzle-orm";
import { requireAuth, AuthRequest } from "../middlewares/auth";
import { CreateOrderBody, ListOrdersQueryParams } from "@workspace/api-zod";

const router = Router();

router.get("/", requireAuth, async (req: AuthRequest, res) => {
  const parsed = ListOrdersQueryParams.safeParse({
    ...req.query,
    page: req.query.page ? Number(req.query.page) : 1,
    limit: req.query.limit ? Number(req.query.limit) : 20,
  });

  const { status, page = 1, limit = 20 } = parsed.success ? parsed.data : { status: undefined, page: 1, limit: 20 };
  const offset = (page - 1) * limit;

  const conditions = [eq(ordersTable.userId, req.userId!)];
  if (status) conditions.push(eq(ordersTable.status, status as "pending" | "approved" | "rejected" | "completed"));

  const where = conditions.length > 1 ? and(...conditions) : conditions[0];

  const [orders, countResult] = await Promise.all([
    db.select().from(ordersTable).where(where).orderBy(desc(ordersTable.createdAt)).limit(limit).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(ordersTable).where(where),
  ]);

  res.json({
    orders: orders.map(formatOrder),
    total: Number(countResult[0].count),
    page,
    limit,
  });
});

router.post("/", requireAuth, async (req: AuthRequest, res) => {
  const parsed = CreateOrderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Dữ liệu không hợp lệ" });
    return;
  }

  const { dealId, orderAmount, shopeeOrderId } = parsed.data;
  const [deal] = await db.select().from(dealsTable).where(eq(dealsTable.id, dealId)).limit(1);

  if (!deal) {
    res.status(404).json({ message: "Không tìm thấy ưu đãi" });
    return;
  }

  const cashbackAmount = Number(orderAmount) * Number(deal.cashbackPercent) / 100;

  const [order] = await db.insert(ordersTable).values({
    userId: req.userId!,
    dealId,
    dealTitle: deal.title,
    shopName: deal.shopName,
    orderAmount: String(orderAmount),
    cashbackAmount: String(cashbackAmount),
    cashbackPercent: deal.cashbackPercent,
    status: "pending",
    shopeeOrderId,
  }).returning();

  await db.update(walletsTable)
    .set({
      pendingCashback: sql`pending_cashback + ${cashbackAmount}`,
    })
    .where(eq(walletsTable.userId, req.userId!));

  await db.insert(transactionsTable).values({
    userId: req.userId!,
    type: "cashback",
    amount: String(cashbackAmount),
    description: `Hoàn tiền từ đơn hàng: ${deal.title}`,
    status: "pending",
    referenceId: String(order.id),
  });

  await db.update(dealsTable)
    .set({ totalOrders: sql`total_orders + 1` })
    .where(eq(dealsTable.id, dealId));

  res.status(201).json(formatOrder(order));
});

router.get("/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ message: "ID không hợp lệ" });
    return;
  }

  const [order] = await db.select().from(ordersTable)
    .where(and(eq(ordersTable.id, id), eq(ordersTable.userId, req.userId!)))
    .limit(1);

  if (!order) {
    res.status(404).json({ message: "Không tìm thấy đơn hàng" });
    return;
  }

  res.json(formatOrder(order));
});

function formatOrder(order: typeof ordersTable.$inferSelect) {
  return {
    id: order.id,
    userId: order.userId,
    dealId: order.dealId,
    dealTitle: order.dealTitle,
    shopName: order.shopName,
    orderAmount: Number(order.orderAmount),
    cashbackAmount: Number(order.cashbackAmount),
    cashbackPercent: Number(order.cashbackPercent),
    status: order.status,
    shopeeOrderId: order.shopeeOrderId,
    createdAt: order.createdAt,
    completedAt: order.completedAt,
  };
}

export default router;
