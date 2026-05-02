import { Router } from "express";
import { db, usersTable, walletsTable, withdrawalsTable, transactionsTable, ordersTable, affiliateLinksTable, dealsTable, pool } from "@workspace/db";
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

// ── Admin profile (current) ──────────────────────────────────────────────────
router.get("/me", async (req: AuthRequest, res) => {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
  if (!user) { res.status(404).json({ message: "Không tìm thấy" }); return; }
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role });
});

// ── Admin Deals CRUD ─────────────────────────────────────────────────────────

// GET /api/admin/deals
router.get("/deals", async (req: AuthRequest, res) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 12;
  const search = req.query.search as string | undefined;
  const offset = (page - 1) * limit;

  const conditions = [];
  if (search) conditions.push(ilike(dealsTable.title, `%${search}%`));

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [deals, countResult] = await Promise.all([
    db.select().from(dealsTable)
      .where(where)
      .orderBy(desc(dealsTable.createdAt))
      .limit(limit).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(dealsTable).where(where),
  ]);

  res.json({
    deals: deals.map(formatAdminDeal),
    total: Number(countResult[0].count),
    page,
    limit,
  });
});

// POST /api/admin/deals
router.post("/deals", async (req: AuthRequest, res) => {
  const { title, shopName, imageUrl, originalPrice, discountedPrice, cashbackPercent, category, shopeeUrl, isTrending, totalOrders, rating } = req.body;

  if (!title || !shopName || !shopeeUrl || originalPrice == null) {
    res.status(400).json({ message: "Thiếu thông tin bắt buộc" });
    return;
  }

  const [deal] = await db.insert(dealsTable).values({
    title,
    shopName,
    imageUrl: imageUrl ?? null,
    originalPrice: String(originalPrice),
    discountedPrice: discountedPrice ? String(discountedPrice) : null,
    cashbackPercent: String(cashbackPercent ?? 12),
    category: category ?? "Khác",
    shopeeUrl,
    isTrending: isTrending ?? false,
    totalOrders: totalOrders ?? 0,
    rating: rating ? String(rating) : null,
    isActive: true,
  }).returning();

  res.status(201).json(formatAdminDeal(deal));
});

// PUT /api/admin/deals/:id
router.put("/deals/:id", async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ message: "ID không hợp lệ" }); return; }

  const { title, shopName, imageUrl, originalPrice, discountedPrice, cashbackPercent, category, shopeeUrl, isTrending, totalOrders, rating, isActive } = req.body;

  const updates: Record<string, any> = {};
  if (title !== undefined) updates.title = title;
  if (shopName !== undefined) updates.shopName = shopName;
  if (imageUrl !== undefined) updates.imageUrl = imageUrl;
  if (originalPrice !== undefined) updates.originalPrice = String(originalPrice);
  if (discountedPrice !== undefined) updates.discountedPrice = discountedPrice ? String(discountedPrice) : null;
  if (cashbackPercent !== undefined) updates.cashbackPercent = String(cashbackPercent);
  if (category !== undefined) updates.category = category;
  if (shopeeUrl !== undefined) updates.shopeeUrl = shopeeUrl;
  if (isTrending !== undefined) updates.isTrending = isTrending;
  if (totalOrders !== undefined) updates.totalOrders = totalOrders;
  if (rating !== undefined) updates.rating = rating ? String(rating) : null;
  if (isActive !== undefined) updates.isActive = isActive;

  const [deal] = await db.update(dealsTable).set(updates).where(eq(dealsTable.id, id)).returning();
  if (!deal) { res.status(404).json({ message: "Không tìm thấy sản phẩm" }); return; }

  res.json(formatAdminDeal(deal));
});

// DELETE /api/admin/deals/:id
router.delete("/deals/:id", async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ message: "ID không hợp lệ" }); return; }

  await db.delete(dealsTable).where(eq(dealsTable.id, id));
  res.json({ message: "Đã xoá sản phẩm" });
});

function formatAdminDeal(deal: typeof dealsTable.$inferSelect) {
  const price = deal.discountedPrice ? Number(deal.discountedPrice) : Number(deal.originalPrice);
  const cb = Number(deal.cashbackPercent);
  return {
    id: deal.id,
    title: deal.title,
    description: deal.description,
    imageUrl: deal.imageUrl,
    shopName: deal.shopName,
    originalPrice: Number(deal.originalPrice),
    discountedPrice: deal.discountedPrice ? Number(deal.discountedPrice) : null,
    cashbackPercent: cb,
    cashbackAmount: Math.round(price * cb / 100),
    category: deal.category,
    shopeeUrl: deal.shopeeUrl,
    isTrending: deal.isTrending,
    totalOrders: deal.totalOrders,
    rating: deal.rating ? Number(deal.rating) : null,
    isActive: deal.isActive,
    createdAt: deal.createdAt,
  };
}

export default router;
