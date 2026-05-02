import { Router } from "express";
import { db, walletsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuthOrOtp, AuthRequest } from "../middlewares/auth";

const router = Router();

router.get("/", requireAuthOrOtp, async (req: AuthRequest, res) => {
  const [wallet] = await db.select().from(walletsTable)
    .where(eq(walletsTable.userId, req.userId!))
    .limit(1);

  if (!wallet) {
    res.json({
      balance: 0,
      pendingCashback: 0,
      confirmedCashback: 0,
      totalWithdrawn: 0,
      totalEarned: 0,
      referralEarnings: 0,
    });
    return;
  }

  res.json({
    balance: Number(wallet.balance),
    pendingCashback: Number(wallet.pendingCashback),
    confirmedCashback: Number(wallet.confirmedCashback),
    totalWithdrawn: Number(wallet.totalWithdrawn),
    totalEarned: Number(wallet.totalEarned),
    referralEarnings: Number(wallet.referralEarnings),
  });
});

export default router;
