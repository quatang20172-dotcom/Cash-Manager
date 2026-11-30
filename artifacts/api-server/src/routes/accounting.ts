import { Router, type NextFunction, type Response } from "express";
import { pool } from "@workspace/db";
import {
  GetAccountingSummaryResponse, ListAccountingReportsQueryParams, ListAccountingReportsResponse,
  ListAccountingRequestsQueryParams, ListAccountingRequestsResponse, CreateAccountingRequestBody,
  ReviewAccountingRequestParams, ReviewAccountingRequestBody,
  ReviewAccountingRequestResponse,
} from "@workspace/api-zod";
import { requireAuth, requireAdmin, type AuthRequest } from "../middlewares/auth";
import { require2faRecent } from "./admin-security";

const router = Router();
router.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
router.use(requireAuth, (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.userRole !== "admin" && req.userRole !== "accountant") {
    res.status(403).json({ message: "Chỉ kế toán và quản trị viên được truy cập." });
    return;
  }
  next();
});

const requestSelect = `
  SELECT r.id, r.created_by AS "createdBy", creator.name AS "creatorName",
         r.title, r.description, r.amount::float8 AS amount, r.status,
         r.created_at AS "createdAt", r.reviewed_at AS "reviewedAt",
         r.reviewed_by AS "reviewedBy", reviewer.name AS "reviewerName",
         r.review_note AS "reviewNote"
  FROM accounting_requests r
  JOIN users creator ON creator.id = r.created_by
  LEFT JOIN users reviewer ON reviewer.id = r.reviewed_by`;

router.get("/summary", async (req: AuthRequest, res): Promise<void> => {
  const { rows } = await pool.query(`
    SELECT
      (SELECT COALESCE(SUM(amount),0) FROM transactions WHERE type='cashback' AND status='completed') AS "cashbackTotal",
      (SELECT COALESCE(SUM(amount),0) FROM withdrawals WHERE status='completed') AS "withdrawalsCompleted",
      (SELECT COALESCE(SUM(amount),0) FROM withdrawals WHERE status='pending') AS "withdrawalsPending",
      (SELECT COUNT(*) FROM withdrawals WHERE status='pending') AS "pendingWithdrawalCount",
      (SELECT COUNT(*) FROM accounting_requests WHERE status='pending' AND ($1::integer IS NULL OR created_by=$1)) AS "pendingRequestCount",
      (SELECT COUNT(*) FROM transactions) AS "transactionCount"
  `, [req.userRole === "admin" ? null : req.userId]);
  const totals = Object.fromEntries(Object.entries(rows[0]).map(([key, value]) => [key, Number(value)]));
  res.json(GetAccountingSummaryResponse.parse(totals));
});

router.get("/reports", async (req: AuthRequest, res): Promise<void> => {
  const parsed = ListAccountingReportsQueryParams.safeParse(req.query);
  if (!parsed.success || !Number.isInteger(parsed.data.page) || !Number.isInteger(parsed.data.limit)) {
    res.status(400).json({ message: "Trang và số dòng phải là số nguyên hợp lệ." });
    return;
  }
  const { page, limit } = parsed.data;
  const [{ rows: items }, { rows: counts }] = await Promise.all([
    pool.query(`
      SELECT t.id, t.user_id AS "userId", u.name AS "userName", t.type,
             t.amount::float8 AS amount, t.description, t.status, t.created_at AS "createdAt"
      FROM transactions t JOIN users u ON u.id=t.user_id
      ORDER BY t.created_at DESC, t.id DESC LIMIT $1 OFFSET $2
    `, [limit, (page - 1) * limit]),
    pool.query("SELECT COUNT(*)::integer AS total FROM transactions"),
  ]);
  res.json(ListAccountingReportsResponse.parse({ items, total: counts[0].total, page, limit }));
});

router.get("/requests", async (req: AuthRequest, res): Promise<void> => {
  const parsed = ListAccountingRequestsQueryParams.safeParse(req.query);
  if (!parsed.success || !Number.isInteger(parsed.data.page) || !Number.isInteger(parsed.data.limit)) {
    res.status(400).json({ message: "Trang và số dòng phải là số nguyên hợp lệ." });
    return;
  }
  const { page, limit } = parsed.data;
  const ownerId = req.userRole === "admin" ? null : req.userId;
  const [{ rows: items }, { rows: counts }] = await Promise.all([
    pool.query(`${requestSelect}
      WHERE ($1::integer IS NULL OR r.created_by=$1)
      ORDER BY (r.status='pending') DESC, r.created_at DESC, r.id DESC LIMIT $2 OFFSET $3`,
    [ownerId, limit, (page - 1) * limit]),
    pool.query("SELECT COUNT(*)::integer AS total FROM accounting_requests WHERE ($1::integer IS NULL OR created_by=$1)", [ownerId]),
  ]);
  res.json(ListAccountingRequestsResponse.parse({ items, total: counts[0].total, page, limit }));
});

router.post("/requests", async (req: AuthRequest, res): Promise<void> => {
  if (req.userRole !== "accountant") {
    res.status(403).json({ message: "Chỉ kế toán được gửi đề nghị; admin xét duyệt riêng." });
    return;
  }
  const parsed = CreateAccountingRequestBody.strict().safeParse(req.body);
  if (!parsed.success || parsed.data.title.trim().length < 3 || parsed.data.description.trim().length < 10) {
    res.status(400).json({ message: "Tiêu đề cần 3–160 ký tự, nội dung cần 10–3000 ký tự và số tiền phải hợp lệ." });
    return;
  }
  const { title, description, amount } = parsed.data;
  if (amount != null && Math.abs(amount * 100 - Math.round(amount * 100)) > 0.0001) {
    res.status(400).json({ message: "Số tiền chỉ được có tối đa hai chữ số thập phân." });
    return;
  }
  // Ownership and workflow state are always server-owned. No wallet writes.
  const { rows: inserted } = await pool.query<{ id: number }>(`
    INSERT INTO accounting_requests (created_by, title, description, amount)
    VALUES ($1,$2,$3,$4) RETURNING id`,
  [req.userId, title.trim(), description.trim(), amount ?? null]);
  const { rows } = await pool.query(`${requestSelect} WHERE r.id=$1`, [inserted[0].id]);
  req.log.info({ requestId: inserted[0].id, accountantId: req.userId }, "Accounting request submitted");
  res.status(201).json(ReviewAccountingRequestResponse.parse(rows[0]));
});

router.post("/requests/:id/review", requireAdmin, require2faRecent, async (req: AuthRequest, res): Promise<void> => {
  const params = ReviewAccountingRequestParams.safeParse(req.params);
  const body = ReviewAccountingRequestBody.strict().safeParse(req.body);
  if (!params.success || !Number.isSafeInteger(params.data.id) || !body.success || body.data.note.trim().length < 3) {
    res.status(400).json({ message: "Mã đề nghị, quyết định hoặc ghi chú xét duyệt không hợp lệ." });
    return;
  }
  const { decision, note } = body.data;
  // Atomic compare-and-set prevents double review; never approve one's own proposal.
  const { rows: updated } = await pool.query<{ id: number }>(`
    UPDATE accounting_requests
    SET status=$1, review_note=$2, reviewed_by=$3, reviewed_at=NOW()
    WHERE id=$4 AND status='pending' AND created_by<>$3 RETURNING id`,
  [decision, note.trim(), req.userId, params.data.id]);
  if (!updated.length) {
    const { rows } = await pool.query("SELECT id FROM accounting_requests WHERE id=$1", [params.data.id]);
    res.status(rows.length ? 409 : 404).json({
      message: rows.length ? "Đề nghị đã được xử lý hoặc anh không thể duyệt đề nghị do chính mình tạo." : "Không tìm thấy đề nghị.",
    });
    return;
  }
  const { rows } = await pool.query(`${requestSelect} WHERE r.id=$1`, [params.data.id]);
  req.log.info({ requestId: params.data.id, adminId: req.userId, decision }, "Accounting request reviewed without moving funds");
  res.json(ReviewAccountingRequestResponse.parse(rows[0]));
});

export default router;
