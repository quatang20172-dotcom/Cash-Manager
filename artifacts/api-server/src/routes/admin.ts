import { Router } from "express";
import { db, usersTable, walletsTable, withdrawalsTable, transactionsTable, ordersTable, affiliateLinksTable, pool } from "@workspace/db";
import { eq, sql, desc, ilike, and, or, count, sum } from "drizzle-orm";
import { requireAuth, AuthRequest } from "../middlewares/auth";
import { Response } from "express";

const router = Router();

// ── Admin guard ──────────────────────────────────────────────────────────────
function requireAdmin(req: AuthRequest, res: Response, next: any) {
  if (req.userRole !== "admin") {
    res.status(403).json({ message: "Chỉ admin mới có quyền truy cập" });
    return;
  }
  next();
}

router.use(requireAuth, requireAdmin);

// ── Dashboard ────────────────────────────────────────────────────────────────
router.get("/dashboard", async (req: AuthRequest, res) => {
  const [
    usersCount,
    shoppersCount,
    linksCount,
    clicksSum,
    pendingWithdrawals,
    pendingWithdrawalAmount,
    completedWithdrawalAmount,
    pendingOrdersCount,
    totalCashbackPaid,
    recentWithdrawals,
    recentUsers,
  ] = await Promise.all([
    pool.query<{cnt:string}>("SELECT COUNT(*) AS cnt FROM users"),
    pool.query<{cnt:string}>("SELECT COUNT(*) AS cnt FROM users WHERE role='shopper'"),
    pool.query<{cnt:string}>("SELECT COUNT(*) AS cnt FROM affiliate_links"),
    pool.query<{s:string}>("SELECT COALESCE(SUM(click_count),0) AS s FROM affiliate_links"),
    pool.query<{cnt:string}>("SELECT COUNT(*) AS cnt FROM withdrawals WHERE status='pending'"),
    pool.query<{s:string}>("SELECT COALESCE(SUM(amount),0) AS s FROM withdrawals WHERE status='pending'"),
    pool.query<{s:string}>("SELECT COALESCE(SUM(amount),0) AS s FROM withdrawals WHERE status='completed'"),
    pool.query<{cnt:string}>("SELECT COUNT(*) AS cnt FROM orders WHERE status='pending'"),
    pool.query<{s:string}>("SELECT COALESCE(SUM(amount),0) AS s FROM transactions WHERE type='cashback' AND status='completed'"),
    pool.query(`
      SELECT w.id, w.amount, w.account_type, w.account_number, w.account_name, w.status, w.created_at,
             u.name AS user_name, u.email AS user_email
      FROM withdrawals w JOIN users u ON u.id = w.user_id
      ORDER BY w.created_at DESC LIMIT 5
    `),
    pool.query(`SELECT id, name, email, role, created_at FROM users ORDER BY created_at DESC LIMIT 5`),
  ]);

  // Revenue chart last 7 days
  const { rows: dailyRevenue } = await pool.query(`
    SELECT DATE(created_at) AS day,
           COALESCE(SUM(CASE WHEN type='cashback' THEN amount ELSE 0 END),0) AS cashback,
           COALESCE(SUM(CASE WHEN type='withdrawal' THEN amount ELSE 0 END),0) AS withdrawals
    FROM transactions
    WHERE created_at >= NOW() - INTERVAL '7 days'
    GROUP BY DATE(created_at)
    ORDER BY day ASC
  `);

  res.json({
    stats: {
      totalUsers: Number(usersCount.rows[0].cnt),
      totalShoppers: Number(shoppersCount.rows[0].cnt),
      totalLinks: Number(linksCount.rows[0].cnt),
      totalClicks: Number(clicksSum.rows[0].s),
      pendingWithdrawals: Number(pendingWithdrawals.rows[0].cnt),
      pendingWithdrawalAmount: Number(pendingWithdrawalAmount.rows[0].s),
      completedWithdrawalAmount: Number(completedWithdrawalAmount.rows[0].s),
      pendingOrders: Number(pendingOrdersCount.rows[0].cnt),
      totalCashbackPaid: Number(totalCashbackPaid.rows[0].s),
    },
    recentWithdrawals: recentWithdrawals.rows.map(w => ({
      ...w, amount: Number(w.amount),
    })),
    recentUsers: recentUsers.rows,
    dailyRevenue: dailyRevenue.map(r => ({
      day: r.day,
      cashback: Number(r.cashback),
      withdrawals: Number(r.withdrawals),
    })),
  });
});

// ── Users ────────────────────────────────────────────────────────────────────
router.get("/users", async (req: AuthRequest, res) => {
  const { search = "", role = "", page = "1", limit = "20" } = req.query as Record<string, string>;
  const offset = (Number(page) - 1) * Number(limit);

  let where = "WHERE 1=1";
  const params: any[] = [];
  if (search) {
    params.push(`%${search}%`);
    where += ` AND (u.name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR u.phone ILIKE $${params.length})`;
  }
  if (role) {
    params.push(role);
    where += ` AND u.role = $${params.length}`;
  }

  params.push(Number(limit));
  params.push(offset);

  const { rows: users } = await pool.query(`
    SELECT u.id, u.name, u.email, u.phone, u.role, u.referral_code, u.created_at,
           COALESCE(w.balance,0) AS balance,
           COALESCE(w.total_earned,0) AS total_earned,
           COALESCE(w.total_withdrawn,0) AS total_withdrawn,
           (SELECT COUNT(*) FROM affiliate_links al WHERE al.user_id = u.id) AS link_count
    FROM users u
    LEFT JOIN wallets w ON w.user_id = u.id
    ${where}
    ORDER BY u.created_at DESC
    LIMIT $${params.length - 1} OFFSET $${params.length}
  `, params);

  const countParams = params.slice(0, -2);
  const { rows: countRows } = await pool.query(
    `SELECT COUNT(*) AS cnt FROM users u ${where}`,
    countParams
  );

  res.json({
    users: users.map(u => ({
      ...u,
      balance: Number(u.balance),
      total_earned: Number(u.total_earned),
      total_withdrawn: Number(u.total_withdrawn),
      link_count: Number(u.link_count),
    })),
    total: Number(countRows[0].cnt),
    page: Number(page),
    limit: Number(limit),
  });
});

router.patch("/users/:id", async (req: AuthRequest, res) => {
  const { id } = req.params;
  const { role, name, note } = req.body as { role?: string; name?: string; note?: string };

  const updates: string[] = [];
  const params: any[] = [];

  if (role) {
    params.push(role);
    updates.push(`role = $${params.length}`);
  }
  if (name) {
    params.push(name);
    updates.push(`name = $${params.length}`);
  }

  if (!updates.length) {
    res.status(400).json({ message: "Không có gì để cập nhật" });
    return;
  }

  params.push(Number(id));
  const { rows } = await pool.query(
    `UPDATE users SET ${updates.join(", ")} WHERE id = $${params.length} RETURNING id, name, email, role`,
    params
  );

  if (!rows.length) { res.status(404).json({ message: "Không tìm thấy user" }); return; }
  res.json(rows[0]);
});

// ── Withdrawals ──────────────────────────────────────────────────────────────
router.get("/withdrawals", async (req: AuthRequest, res) => {
  const { status = "", page = "1", limit = "20" } = req.query as Record<string, string>;
  const offset = (Number(page) - 1) * Number(limit);

  let where = "WHERE 1=1";
  const params: any[] = [];
  if (status) {
    params.push(status);
    where += ` AND w.status = $${params.length}`;
  }
  params.push(Number(limit)); params.push(offset);

  const { rows } = await pool.query(`
    SELECT w.id, w.amount, w.account_type, w.account_number, w.account_name,
           w.status, w.note, w.created_at, w.processed_at,
           u.id AS user_id, u.name AS user_name, u.email AS user_email, u.phone AS user_phone
    FROM withdrawals w JOIN users u ON u.id = w.user_id
    ${where}
    ORDER BY CASE WHEN w.status='pending' THEN 0 ELSE 1 END, w.created_at DESC
    LIMIT $${params.length - 1} OFFSET $${params.length}
  `, params);

  const countParams = params.slice(0, -2);
  const { rows: cr } = await pool.query(`SELECT COUNT(*) AS cnt FROM withdrawals w ${where}`, countParams);

  res.json({
    withdrawals: rows.map(w => ({ ...w, amount: Number(w.amount) })),
    total: Number(cr[0].cnt),
    page: Number(page),
    limit: Number(limit),
  });
});

router.patch("/withdrawals/:id", async (req: AuthRequest, res) => {
  const { id } = req.params;
  const { action, note } = req.body as { action: "approve" | "reject"; note?: string };

  if (!["approve", "reject"].includes(action)) {
    res.status(400).json({ message: "Hành động không hợp lệ (approve | reject)" });
    return;
  }

  const newStatus = action === "approve" ? "completed" : "rejected";

  const { rows } = await pool.query(
    `UPDATE withdrawals SET status=$1, note=$2, processed_at=NOW() WHERE id=$3 AND status='pending'
     RETURNING id, amount, user_id, account_type, account_number, account_name, status, note`,
    [newStatus, note ?? null, Number(id)]
  );

  if (!rows.length) {
    res.status(404).json({ message: "Không tìm thấy lệnh rút hoặc đã xử lý rồi" });
    return;
  }

  // If rejected, refund balance
  if (action === "reject") {
    await pool.query(
      `UPDATE wallets SET balance = balance + $1, total_withdrawn = total_withdrawn - $1 WHERE user_id = $2`,
      [rows[0].amount, rows[0].user_id]
    );
    await pool.query(
      `UPDATE transactions SET status='failed' WHERE reference_id=$1 AND type='withdrawal'`,
      [String(id)]
    );
  } else {
    await pool.query(
      `UPDATE transactions SET status='completed' WHERE reference_id=$1 AND type='withdrawal'`,
      [String(id)]
    );
  }

  res.json({ ...rows[0], amount: Number(rows[0].amount) });
});

// ── Orders & Links ───────────────────────────────────────────────────────────
router.get("/orders", async (req: AuthRequest, res) => {
  const { status = "", page = "1", limit = "20" } = req.query as Record<string, string>;
  const offset = (Number(page) - 1) * Number(limit);
  const params: any[] = [];
  let where = "WHERE 1=1";
  if (status) { params.push(status); where += ` AND o.status=$${params.length}`; }
  params.push(Number(limit)); params.push(offset);

  const { rows } = await pool.query(`
    SELECT o.*, u.name AS user_name, u.email AS user_email
    FROM orders o JOIN users u ON u.id = o.user_id
    ${where}
    ORDER BY o.created_at DESC
    LIMIT $${params.length - 1} OFFSET $${params.length}
  `, params);

  const { rows: cr } = await pool.query(
    `SELECT COUNT(*) AS cnt FROM orders o ${where}`,
    params.slice(0, -2)
  );

  res.json({
    orders: rows.map(o => ({
      ...o,
      order_amount: Number(o.order_amount),
      cashback_amount: Number(o.cashback_amount),
      cashback_percent: Number(o.cashback_percent),
    })),
    total: Number(cr[0].cnt),
  });
});

router.get("/links", async (req: AuthRequest, res) => {
  const { search = "", page = "1", limit = "20" } = req.query as Record<string, string>;
  const offset = (Number(page) - 1) * Number(limit);
  const params: any[] = [];
  let where = "WHERE 1=1";
  if (search) {
    params.push(`%${search}%`);
    where += ` AND (al.product_title ILIKE $${params.length} OR al.original_url ILIKE $${params.length} OR u.name ILIKE $${params.length})`;
  }
  params.push(Number(limit)); params.push(offset);

  const { rows } = await pool.query(`
    SELECT al.id, al.tracking_code, al.original_url, al.product_title, al.product_image,
           al.cashback_percent, al.click_count, al.is_active, al.created_at, al.phone,
           al.shop_name, al.product_price,
           u.id AS user_id, u.name AS user_name, u.email AS user_email
    FROM affiliate_links al
    LEFT JOIN users u ON u.id = al.user_id
    ${where}
    ORDER BY al.created_at DESC
    LIMIT $${params.length - 1} OFFSET $${params.length}
  `, params);

  const { rows: cr } = await pool.query(
    `SELECT COUNT(*) AS cnt FROM affiliate_links al LEFT JOIN users u ON u.id = al.user_id ${where}`,
    params.slice(0, -2)
  );

  res.json({
    links: rows.map(l => ({
      ...l,
      cashback_percent: Number(l.cashback_percent),
      product_price: l.product_price ? Number(l.product_price) : null,
    })),
    total: Number(cr[0].cnt),
  });
});

// ── Settings ─────────────────────────────────────────────────────────────────
router.get("/settings", async (req: AuthRequest, res) => {
  const { rows } = await pool.query(
    "SELECT key, value, label, description, category FROM platform_settings ORDER BY category, key"
  );
  res.json(rows);
});

router.patch("/settings", async (req: AuthRequest, res) => {
  const updates = req.body as Record<string, string>;

  for (const [key, value] of Object.entries(updates)) {
    await pool.query(
      "UPDATE platform_settings SET value=$1, updated_at=NOW() WHERE key=$2",
      [String(value), key]
    );
  }

  const { rows } = await pool.query(
    "SELECT key, value, label, description, category FROM platform_settings ORDER BY category, key"
  );
  res.json(rows);
});

// ── Commission tiers ─────────────────────────────────────────────────────────
// Each row is a SHARE-BASED split (0-100% each) of whatever commission a sale earns from the platform.
// system + refL1 + refL2 + endUser MUST sum to 100. totalPercent is just an informational reference rate.
const PLATFORM_LABELS: Record<string, string> = { shopee: "Shopee", lazada: "Lazada", tiktok: "TikTok Shop" };

const tierSelectSql = `SELECT id, platform,
   total_percent::float AS "totalPercent",
   system_percent::float AS "systemPercent",
   ref_l1_percent::float AS "refL1Percent",
   ref_l2_percent::float AS "refL2Percent",
   end_user_percent::float AS "endUserPercent",
   updated_at AS "updatedAt"
 FROM commission_tiers ORDER BY platform`;

router.get("/commission-tiers", async (req: AuthRequest, res) => {
  const { rows } = await pool.query(tierSelectSql);
  res.json(rows.map(r => ({ ...r, platformLabel: PLATFORM_LABELS[r.platform] ?? r.platform })));
});

router.put("/commission-tiers", async (req: AuthRequest, res) => {
  const updates = req.body as Array<{
    platform: "shopee" | "lazada" | "tiktok";
    systemPercent: number; refL1Percent: number; refL2Percent: number; endUserPercent: number;
    totalPercent?: number;
  }>;

  if (!Array.isArray(updates) || updates.length === 0) {
    res.status(400).json({ message: "Body phải là mảng cấu hình theo platform" });
    return;
  }

  const { rows: existing } = await pool.query<{ platform: string }>(
    "SELECT platform FROM commission_tiers"
  );
  const knownPlatforms = new Set(existing.map(r => r.platform));

  // Validate each row: shares 0-100, sum = 100 (±0.01)
  const seen = new Set<string>();
  for (const u of updates) {
    if (!knownPlatforms.has(u.platform)) {
      res.status(400).json({ message: `Platform không hợp lệ: ${u.platform}` });
      return;
    }
    if (seen.has(u.platform)) {
      res.status(400).json({ message: `Trùng cấu hình cho platform: ${u.platform}` });
      return;
    }
    seen.add(u.platform);
    const parts = [u.systemPercent, u.refL1Percent, u.refL2Percent, u.endUserPercent];
    if (parts.some(p => typeof p !== "number" || !isFinite(p) || p < 0 || p > 100 || isNaN(p))) {
      res.status(400).json({ message: `Giá trị không hợp lệ cho ${u.platform} (mỗi tỷ lệ 0-100)` });
      return;
    }
    if (u.totalPercent !== undefined && (typeof u.totalPercent !== "number" || !isFinite(u.totalPercent) || u.totalPercent < 0 || u.totalPercent > 100)) {
      res.status(400).json({ message: `Hoa hồng tham chiếu không hợp lệ cho ${u.platform} (0-100)` });
      return;
    }
    const sum = parts.reduce((s, p) => s + p, 0);
    if (Math.abs(sum - 100) > 0.01) {
      res.status(400).json({
        message: `Tổng tỷ lệ phân chia của ${PLATFORM_LABELS[u.platform]} (${sum.toFixed(2)}%) phải bằng 100%`
      });
      return;
    }
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const u of updates) {
      if (u.totalPercent !== undefined) {
        await client.query(
          `UPDATE commission_tiers
           SET total_percent=$1, system_percent=$2, ref_l1_percent=$3, ref_l2_percent=$4, end_user_percent=$5, updated_at=NOW()
           WHERE platform=$6`,
          [u.totalPercent, u.systemPercent, u.refL1Percent, u.refL2Percent, u.endUserPercent, u.platform]
        );
      } else {
        await client.query(
          `UPDATE commission_tiers
           SET system_percent=$1, ref_l1_percent=$2, ref_l2_percent=$3, end_user_percent=$4, updated_at=NOW()
           WHERE platform=$5`,
          [u.systemPercent, u.refL1Percent, u.refL2Percent, u.endUserPercent, u.platform]
        );
      }
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }

  const { rows } = await pool.query(tierSelectSql);
  res.json(rows.map(r => ({ ...r, platformLabel: PLATFORM_LABELS[r.platform] ?? r.platform })));
});

// Preview: distribute a given commission amount (% or VND) across the tiers for a platform.
// Note: totalPercent stored on the tier is informational only — actual computation uses the
// caller-provided commissionPercent (the real rate from a sale).
router.get("/commission-tiers/preview", async (req: AuthRequest, res) => {
  const platform = String(req.query.platform || "");
  const commissionPercent = Number(req.query.commissionPercent ?? 0);
  const orderAmountRaw = req.query.orderAmount;
  const orderAmount = orderAmountRaw === undefined || orderAmountRaw === "" ? 0 : Number(orderAmountRaw);

  if (!["shopee", "lazada", "tiktok"].includes(platform)) {
    res.status(400).json({ message: "Platform không hợp lệ" });
    return;
  }
  if (!isFinite(commissionPercent) || commissionPercent < 0 || commissionPercent > 100) {
    res.status(400).json({ message: "commissionPercent phải là số hữu hạn trong khoảng 0-100" });
    return;
  }
  if (!isFinite(orderAmount) || orderAmount < 0 || orderAmount > 1e15) {
    res.status(400).json({ message: "orderAmount phải là số hữu hạn không âm" });
    return;
  }

  const { rows } = await pool.query(
    `SELECT system_percent::float AS s, ref_l1_percent::float AS l1, ref_l2_percent::float AS l2, end_user_percent::float AS eu
     FROM commission_tiers WHERE platform=$1`, [platform]
  );
  if (rows.length === 0) { res.status(404).json({ message: "Không tìm thấy cấu hình" }); return; }
  const t = rows[0];

  const pctOf = (share: number) => +(commissionPercent * share / 100).toFixed(4);

  let amountVnd: any = null;
  if (orderAmount > 0) {
    const totalCommission = Math.round(orderAmount * commissionPercent / 100);
    // Round N-1 tiers, assign remainder to endUser so the parts always sum to totalCommission
    const sysAmt = Math.round(totalCommission * t.s / 100);
    const l1Amt  = Math.round(totalCommission * t.l1 / 100);
    const l2Amt  = Math.round(totalCommission * t.l2 / 100);
    const euAmt  = totalCommission - sysAmt - l1Amt - l2Amt;
    amountVnd = { system: sysAmt, refL1: l1Amt, refL2: l2Amt, endUser: euAmt, totalCommission };
  }

  res.json({
    platform,
    inputs: { commissionPercent, orderAmount },
    shares: { system: t.s, refL1: t.l1, refL2: t.l2, endUser: t.eu },
    effectivePercent: {
      system: pctOf(t.s),
      refL1: pctOf(t.l1),
      refL2: pctOf(t.l2),
      endUser: pctOf(t.eu),
    },
    amountVnd,
  });
});

// ── Admin profile (current) ──────────────────────────────────────────────────
router.get("/me", async (req: AuthRequest, res) => {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
  if (!user) { res.status(404).json({ message: "Không tìm thấy" }); return; }
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role });
});

export default router;
