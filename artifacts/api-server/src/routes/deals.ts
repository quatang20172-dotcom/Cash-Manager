import { Router } from "express";
import { db, dealsTable } from "@workspace/db";
import { eq, ilike, and, gte, desc, sql } from "drizzle-orm";
import { ListDealsQueryParams, ListTrendingDealsQueryParams } from "@workspace/api-zod";

const router = Router();

router.get("/", async (req, res) => {
  const parsed = ListDealsQueryParams.safeParse({
    ...req.query,
    page: req.query.page ? Number(req.query.page) : 1,
    limit: req.query.limit ? Number(req.query.limit) : 20,
    minCashback: req.query.minCashback ? Number(req.query.minCashback) : undefined,
  });

  if (!parsed.success) {
    res.status(400).json({ message: "Tham số không hợp lệ" });
    return;
  }

  const { search, category, minCashback, page = 1, limit = 20 } = parsed.data;
  const offset = (page - 1) * limit;

  const conditions = [eq(dealsTable.isActive, true)];
  if (search) conditions.push(ilike(dealsTable.title, `%${search}%`));
  if (category) conditions.push(eq(dealsTable.category, category));
  if (minCashback) conditions.push(gte(dealsTable.cashbackPercent, String(minCashback)));

  const where = conditions.length > 1 ? and(...conditions) : conditions[0];

  const [deals, countResult] = await Promise.all([
    db.select().from(dealsTable).where(where).orderBy(desc(dealsTable.isTrending), desc(dealsTable.totalOrders))
      .limit(limit).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(dealsTable).where(where),
  ]);

  res.json({
    deals: deals.map(formatDeal),
    total: Number(countResult[0].count),
    page,
    limit,
  });
});

router.get("/trending", async (req, res) => {
  const parsed = ListTrendingDealsQueryParams.safeParse({
    limit: req.query.limit ? Number(req.query.limit) : 10,
  });
  const limit = parsed.success ? (parsed.data.limit ?? 10) : 10;

  const deals = await db.select().from(dealsTable)
    .where(and(eq(dealsTable.isTrending, true), eq(dealsTable.isActive, true)))
    .orderBy(desc(dealsTable.totalOrders))
    .limit(limit);

  res.json(deals.map(formatDeal));
});

router.get("/categories", async (req, res) => {
  const result = await db.select({
    category: dealsTable.category,
    count: sql<number>`count(*)`,
  }).from(dealsTable).where(eq(dealsTable.isActive, true)).groupBy(dealsTable.category);

  res.json(result.map(r => ({
    name: r.category,
    dealCount: Number(r.count),
  })));
});

router.get("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ message: "ID không hợp lệ" });
    return;
  }

  const [deal] = await db.select().from(dealsTable).where(eq(dealsTable.id, id)).limit(1);
  if (!deal) {
    res.status(404).json({ message: "Không tìm thấy ưu đãi" });
    return;
  }

  res.json(formatDeal(deal));
});

function formatDeal(deal: typeof dealsTable.$inferSelect) {
  return {
    id: deal.id,
    title: deal.title,
    description: deal.description,
    imageUrl: deal.imageUrl,
    shopName: deal.shopName,
    shopImageUrl: deal.shopImageUrl,
    originalPrice: Number(deal.originalPrice),
    discountedPrice: deal.discountedPrice ? Number(deal.discountedPrice) : undefined,
    cashbackPercent: Number(deal.cashbackPercent),
    cashbackAmount: deal.discountedPrice
      ? Number(deal.discountedPrice) * Number(deal.cashbackPercent) / 100
      : Number(deal.originalPrice) * Number(deal.cashbackPercent) / 100,
    category: deal.category,
    shopeeUrl: deal.shopeeUrl,
    isTrending: deal.isTrending,
    totalOrders: deal.totalOrders,
    rating: deal.rating ? Number(deal.rating) : undefined,
    createdAt: deal.createdAt,
  };
}

export default router;
