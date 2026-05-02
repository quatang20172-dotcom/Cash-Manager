import { Router } from "express";
import { db, transactionsTable } from "@workspace/db";
import { eq, and, sql, desc } from "drizzle-orm";
import { requireAuthOrOtp, AuthRequest } from "../middlewares/auth";
import { ListTransactionsQueryParams } from "@workspace/api-zod";

const router = Router();

router.get("/", requireAuthOrOtp, async (req: AuthRequest, res) => {
  const parsed = ListTransactionsQueryParams.safeParse({
    ...req.query,
    page: req.query.page ? Number(req.query.page) : 1,
    limit: req.query.limit ? Number(req.query.limit) : 20,
  });

  const { type, page = 1, limit = 20 } = parsed.success ? parsed.data : { type: undefined, page: 1, limit: 20 };
  const offset = (page - 1) * limit;

  const conditions = [eq(transactionsTable.userId, req.userId!)];
  if (type) conditions.push(eq(transactionsTable.type, type as "cashback" | "withdrawal" | "referral" | "bonus"));
  const where = conditions.length > 1 ? and(...conditions) : conditions[0];

  const [transactions, countResult] = await Promise.all([
    db.select().from(transactionsTable).where(where).orderBy(desc(transactionsTable.createdAt)).limit(limit).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(transactionsTable).where(where),
  ]);

  res.json({
    transactions: transactions.map(t => ({
      id: t.id,
      userId: t.userId,
      type: t.type,
      amount: Number(t.amount),
      description: t.description,
      status: t.status,
      referenceId: t.referenceId,
      createdAt: t.createdAt,
    })),
    total: Number(countResult[0].count),
    page,
    limit,
  });
});

export default router;
