// Auto-payout settings + bulk approve, gated behind 2FA when admin has it enabled
import { Router, type Response, type NextFunction } from "express";
import { pool } from "@workspace/db";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { require2faRecent } from "./admin-security";
import { logger } from "../lib/logger";

const router = Router();

function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (req.userRole !== "admin") return res.status(403).json({ message: "Chỉ admin" });
  next();
}

router.use(requireAuth, requireAdmin);

const ALLOWED_ACCOUNT_TYPES = new Set(["momo", "zalopay", "bank_transfer", "shopee_pay"]);

// ── GET /api/admin/payout/auto-settings ────────────────────────────
router.get("/auto-settings", async (_req, res) => {
  const { rows } = await pool.query("SELECT * FROM auto_payout_settings WHERE id = 1");
  if (!rows.length) return res.status(500).json({ message: "Cấu hình không tồn tại" });
  const r = rows[0];
  res.json({
    enabled: r.enabled,
    maxAmountPerTx: Number(r.max_amount_per_tx),
    dailyTotalLimit: Number(r.daily_total_limit),
    allowedAccountTypes: r.allowed_account_types,
    minAccountAgeDays: r.min_account_age_days,
    requireTwoFaForChanges: r.require_two_fa_for_changes,
    updatedAt: r.updated_at,
    updatedBy: r.updated_by,
  });
});

// ── PUT /api/admin/payout/auto-settings ── (2FA gated) ────────────
router.put("/auto-settings", require2faRecent, async (req: AuthRequest, res) => {
  const b = req.body ?? {};
  const enabled = !!b.enabled;
  const maxAmountPerTx = Number(b.maxAmountPerTx);
  const dailyTotalLimit = Number(b.dailyTotalLimit);
  const minAccountAgeDays = Math.max(0, Math.floor(Number(b.minAccountAgeDays ?? 0)));
  const requireTwoFaForChanges = b.requireTwoFaForChanges !== false;

  if (!Number.isFinite(maxAmountPerTx) || maxAmountPerTx < 50000 || maxAmountPerTx > 100_000_000) {
    return res.status(400).json({ message: "Giới hạn mỗi giao dịch phải từ 50.000đ đến 100.000.000đ" });
  }
  if (!Number.isFinite(dailyTotalLimit) || dailyTotalLimit < maxAmountPerTx || dailyTotalLimit > 1_000_000_000) {
    return res.status(400).json({ message: "Tổng giới hạn ngày phải >= giới hạn mỗi giao dịch và <= 1 tỷ" });
  }
  if (minAccountAgeDays > 365) return res.status(400).json({ message: "Tuổi tài khoản tối đa 365 ngày" });

  const allowed = Array.isArray(b.allowedAccountTypes) ? b.allowedAccountTypes : [];
  const cleanAllowed = allowed
    .map((s: any) => String(s))
    .filter((s: string) => ALLOWED_ACCOUNT_TYPES.has(s));
  if (cleanAllowed.length === 0) {
    return res.status(400).json({ message: "Phải chọn ít nhất 1 phương thức thanh toán cho phép tự động" });
  }

  const { rows } = await pool.query(
    `UPDATE auto_payout_settings
     SET enabled=$1, max_amount_per_tx=$2, daily_total_limit=$3,
         allowed_account_types=$4, min_account_age_days=$5,
         require_two_fa_for_changes=$6, updated_at=NOW(), updated_by=$7
     WHERE id=1 RETURNING *`,
    [enabled, maxAmountPerTx, dailyTotalLimit, cleanAllowed, minAccountAgeDays, requireTwoFaForChanges, req.userId]
  );
  const r = rows[0];
  logger.info({ adminId: req.userId, enabled, maxAmountPerTx, dailyTotalLimit }, "auto-payout settings updated");
  res.json({
    enabled: r.enabled,
    maxAmountPerTx: Number(r.max_amount_per_tx),
    dailyTotalLimit: Number(r.daily_total_limit),
    allowedAccountTypes: r.allowed_account_types,
    minAccountAgeDays: r.min_account_age_days,
    requireTwoFaForChanges: r.require_two_fa_for_changes,
    updatedAt: r.updated_at,
    updatedBy: r.updated_by,
  });
});

// ── POST /api/admin/payout/bulk-approve ── (2FA gated, transactional) ───
// Body: { ids: number[], note?: string }
router.post("/bulk-approve", require2faRecent, async (req: AuthRequest, res) => {
  const ids: number[] = Array.isArray(req.body?.ids) ? req.body.ids.filter((n: any) => Number.isInteger(n)) : [];
  const note = String(req.body?.note ?? "Duyệt hàng loạt").slice(0, 500);
  if (ids.length === 0) return res.status(400).json({ message: "Không có lệnh nào được chọn" });
  if (ids.length > 200) return res.status(400).json({ message: "Tối đa 200 lệnh mỗi lần" });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      `UPDATE withdrawals
       SET status='completed', note=$2, processed_at=NOW(), processed_by=$3
       WHERE id = ANY($1::int[]) AND status='pending'
       RETURNING id, user_id, amount`,
      [ids, note, req.userId]
    );
    if (rows.length > 0) {
      const refIds = rows.map(r => String(r.id));
      await client.query(
        `UPDATE transactions SET status='completed'
         WHERE type='withdrawal' AND reference_id = ANY($1::text[])`,
        [refIds]
      );
    }
    await client.query("COMMIT");

    logger.info({ adminId: req.userId, approvedCount: rows.length, requested: ids.length }, "bulk approve");
    res.json({
      approvedCount: rows.length,
      requestedCount: ids.length,
      skippedCount: ids.length - rows.length,
      totalAmount: rows.reduce((s, r) => s + Number(r.amount), 0),
    });
  } catch (err) {
    await client.query("ROLLBACK");
    logger.error({ err, adminId: req.userId }, "bulk approve failed");
    res.status(500).json({ message: "Duyệt hàng loạt thất bại — đã rollback" });
  } finally {
    client.release();
  }
});

/**
 * Try to auto-approve a freshly created withdrawal if it matches the auto-payout policy.
 * Wrapped in a transaction that LOCKs the auto_payout_settings row (id=1) — this serializes
 * all concurrent auto-approve checks so the daily-total-limit can never be exceeded.
 * Called from POST /api/withdrawals after the row is inserted.
 */
export async function tryAutoApprove(withdrawalId: number): Promise<{ autoProcessed: boolean; reason?: string }> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // SERIALIZATION POINT: lock the singleton settings row so concurrent calls queue here.
    // This is cheap (one row) and prevents the daily-limit race.
    const { rows: cfg } = await client.query("SELECT * FROM auto_payout_settings WHERE id = 1 FOR UPDATE");
    const settings = cfg[0];
    if (!settings?.enabled) { await client.query("ROLLBACK"); return { autoProcessed: false, reason: "auto-payout disabled" }; }

    // Re-read withdrawal under lock (status must still be pending)
    const { rows: wRows } = await client.query(
      `SELECT w.*, u.created_at AS user_created_at
       FROM withdrawals w JOIN users u ON u.id = w.user_id
       WHERE w.id = $1 AND w.status = 'pending'
       FOR UPDATE OF w`,
      [withdrawalId]
    );
    if (wRows.length === 0) { await client.query("ROLLBACK"); return { autoProcessed: false, reason: "not pending" }; }
    const w = wRows[0];
    const amount = Number(w.amount);

    if (amount > Number(settings.max_amount_per_tx)) { await client.query("ROLLBACK"); return { autoProcessed: false, reason: "exceeds per-tx cap" }; }
    if (!Array.isArray(settings.allowed_account_types) || !settings.allowed_account_types.includes(w.account_type)) {
      await client.query("ROLLBACK"); return { autoProcessed: false, reason: "account type not allowed" };
    }
    const ageDays = (Date.now() - new Date(w.user_created_at).getTime()) / 86_400_000;
    if (ageDays < Number(settings.min_account_age_days)) {
      await client.query("ROLLBACK"); return { autoProcessed: false, reason: `account age ${ageDays.toFixed(1)}d < ${settings.min_account_age_days}d` };
    }

    // Daily limit check inside the same transaction (consistent under settings lock)
    const { rows: dailyRows } = await client.query<{ s: string }>(
      `SELECT COALESCE(SUM(amount),0) AS s FROM withdrawals
       WHERE auto_processed = true AND processed_at::date = CURRENT_DATE`
    );
    const dailyUsed = Number(dailyRows[0].s);
    if (dailyUsed + amount > Number(settings.daily_total_limit)) {
      await client.query("ROLLBACK");
      return { autoProcessed: false, reason: "daily limit exceeded" };
    }

    await client.query(
      `UPDATE withdrawals SET status='completed', processed_at=NOW(), auto_processed=true,
         note=COALESCE(note,'') || '[Tự động duyệt]'
       WHERE id=$1 AND status='pending'`,
      [withdrawalId]
    );
    await client.query(
      `UPDATE transactions SET status='completed' WHERE type='withdrawal' AND reference_id=$1`,
      [String(withdrawalId)]
    );
    await client.query("COMMIT");

    logger.info({ withdrawalId, amount, accountType: w.account_type }, "auto-approved withdrawal");
    return { autoProcessed: true };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    logger.error({ err, withdrawalId }, "auto-approve transaction failed");
    return { autoProcessed: false, reason: "transaction error" };
  } finally {
    client.release();
  }
}

export default router;
