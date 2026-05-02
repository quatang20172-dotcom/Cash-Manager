import { Router } from "express";
import { db, usersTable, affiliateLinksTable, walletsTable, withdrawalsTable } from "@workspace/db";
import { eq, desc, count, sum, sql } from "drizzle-orm";
import { requireAuth, AuthRequest } from "../middlewares/auth";

const router = Router();

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("84") && digits.length === 11) return "0" + digits.slice(2);
  return digits;
}

// GET /api/user/stats — link count, clicks, cashback earned
router.get("/stats", requireAuth, async (req: AuthRequest, res) => {
  const userId = req.userId!;

  const [linkStats] = await db
    .select({
      totalLinks: count(affiliateLinksTable.id),
      totalClicks: sum(affiliateLinksTable.clickCount),
    })
    .from(affiliateLinksTable)
    .where(eq(affiliateLinksTable.userId, userId));

  const [wallet] = await db.select().from(walletsTable).where(eq(walletsTable.userId, userId)).limit(1);

  res.json({
    totalLinks: Number(linkStats?.totalLinks ?? 0),
    totalClicks: Number(linkStats?.totalClicks ?? 0),
    totalEarned: Number(wallet?.totalEarned ?? 0),
    balance: Number(wallet?.balance ?? 0),
    pendingCashback: Number(wallet?.pendingCashback ?? 0),
    totalWithdrawn: Number(wallet?.totalWithdrawn ?? 0),
    referralEarnings: Number(wallet?.referralEarnings ?? 0),
  });
});

// GET /api/user/links — link history for authenticated user
router.get("/links", requireAuth, async (req: AuthRequest, res) => {
  const userId = req.userId!;
  const links = await db
    .select()
    .from(affiliateLinksTable)
    .where(eq(affiliateLinksTable.userId, userId))
    .orderBy(desc(affiliateLinksTable.createdAt))
    .limit(50);

  res.json(links.map(l => ({
    ...l,
    cashbackPercent: Number(l.cashbackPercent),
    productPrice: l.productPrice ? Number(l.productPrice) : null,
    cashbackAmount: l.productPrice
      ? Math.round(Number(l.productPrice) * Number(l.cashbackPercent) / 100)
      : null,
  })));
});

// PATCH /api/user/profile — update name, phone, payment accounts
router.patch("/profile", requireAuth, async (req: AuthRequest, res) => {
  const userId = req.userId!;
  const { name, phone, momoPhone, bankName, bankAccount, bankOwnerName } = req.body as {
    name?: string;
    phone?: string;
    momoPhone?: string;
    bankName?: string;
    bankAccount?: string;
    bankOwnerName?: string;
  };

  const updates: Partial<typeof usersTable.$inferInsert> = {};

  if (name?.trim()) updates.name = name.trim();

  if (phone !== undefined) {
    const normalized = phone ? normalizePhone(phone) : null;
    if (normalized && (normalized.length !== 10 || !normalized.startsWith("0"))) {
      res.status(400).json({ message: "Số điện thoại không hợp lệ (10 chữ số, bắt đầu 0)" });
      return;
    }
    if (normalized) {
      const existing = await db.select({ id: usersTable.id }).from(usersTable)
        .where(eq(usersTable.phone, normalized)).limit(1);
      if (existing.length > 0 && existing[0].id !== userId) {
        res.status(409).json({ message: "Số điện thoại đã được sử dụng bởi tài khoản khác" });
        return;
      }
    }
    updates.phone = normalized;
  }

  if (momoPhone !== undefined) updates.momoPhone = momoPhone || null;
  if (bankName !== undefined) updates.bankName = bankName || null;
  if (bankAccount !== undefined) updates.bankAccount = bankAccount || null;
  if (bankOwnerName !== undefined) updates.bankOwnerName = bankOwnerName || null;

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ message: "Không có gì để cập nhật" });
    return;
  }

  const [updated] = await db.update(usersTable).set(updates).where(eq(usersTable.id, userId)).returning();

  res.json({
    id: updated.id,
    email: updated.email,
    name: updated.name,
    phone: updated.phone,
    role: updated.role,
    referralCode: updated.referralCode,
    referredByCode: updated.referredByCode,
    avatarUrl: updated.avatarUrl,
    momoPhone: updated.momoPhone,
    bankName: updated.bankName,
    bankAccount: updated.bankAccount,
    bankOwnerName: updated.bankOwnerName,
    createdAt: updated.createdAt,
  });
});

export default router;
