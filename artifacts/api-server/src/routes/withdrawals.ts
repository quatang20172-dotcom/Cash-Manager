import { Router } from "express";
import { db, withdrawalsTable, walletsTable, transactionsTable } from "@workspace/db";
import { eq, sql, desc } from "drizzle-orm";
import { requireAuthOrOtp, AuthRequest } from "../middlewares/auth";
import { CreateWithdrawalBody } from "@workspace/api-zod";

const router = Router();

router.get("/", requireAuthOrOtp, async (req: AuthRequest, res) => {
  const withdrawals = await db.select().from(withdrawalsTable)
    .where(eq(withdrawalsTable.userId, req.userId!))
    .orderBy(desc(withdrawalsTable.createdAt));

  res.json(withdrawals.map(w => ({
    id: w.id,
    userId: w.userId,
    amount: Number(w.amount),
    accountType: w.accountType,
    accountNumber: w.accountNumber,
    accountName: w.accountName,
    status: w.status,
    note: w.note,
    createdAt: w.createdAt,
    processedAt: w.processedAt,
  })));
});

router.post("/", requireAuthOrOtp, async (req: AuthRequest, res) => {
  const parsed = CreateWithdrawalBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Dữ liệu không hợp lệ", errors: parsed.error.issues });
    return;
  }

  const { amount, accountType, accountNumber, accountName } = parsed.data;

  const [wallet] = await db.select().from(walletsTable)
    .where(eq(walletsTable.userId, req.userId!)).limit(1);

  if (!wallet || Number(wallet.balance) < amount) {
    res.status(400).json({ message: "Số dư không đủ để thực hiện rút tiền" });
    return;
  }

  if (amount < 50000) {
    res.status(400).json({ message: "Số tiền rút tối thiểu là 50,000 VND" });
    return;
  }

  const [withdrawal] = await db.insert(withdrawalsTable).values({
    userId: req.userId!,
    amount: String(amount),
    accountType: accountType as "momo" | "zalopay" | "bank_transfer" | "shopee_pay",
    accountNumber,
    accountName,
    status: "pending",
  }).returning();

  await db.update(walletsTable).set({
    balance: sql`balance - ${amount}`,
    totalWithdrawn: sql`total_withdrawn + ${amount}`,
  }).where(eq(walletsTable.userId, req.userId!));

  await db.insert(transactionsTable).values({
    userId: req.userId!,
    type: "withdrawal",
    amount: String(amount),
    description: `Rút tiền về ${accountType}: ${accountNumber}`,
    status: "pending",
    referenceId: String(withdrawal.id),
  });

  res.status(201).json({
    id: withdrawal.id,
    userId: withdrawal.userId,
    amount: Number(withdrawal.amount),
    accountType: withdrawal.accountType,
    accountNumber: withdrawal.accountNumber,
    accountName: withdrawal.accountName,
    status: withdrawal.status,
    note: withdrawal.note,
    createdAt: withdrawal.createdAt,
    processedAt: withdrawal.processedAt,
  });
});

export default router;
