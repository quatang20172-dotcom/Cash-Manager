import { Router } from "express";
import { db, supportTicketsTable, usersTable } from "@workspace/db";
import { eq, desc, and, or, ilike, sql } from "drizzle-orm";
import { requireAuth, optionalAuth, type AuthRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router = Router();

const VALID_STATUSES = ["open", "in_progress", "resolved", "closed"];
const VALID_PRIORITIES = ["low", "normal", "high", "urgent"];
const VALID_CATEGORIES = ["general", "cashback", "payment", "account", "affiliate", "orders", "other"];

// ── POST /api/support/tickets ─────────────────────────────────────
router.post("/tickets", optionalAuth, async (req: AuthRequest, res) => {
  const { email, name, subject, category, message, priority } = req.body;
  if (!email || !name || !subject || !message)
    return res.status(400).json({ message: "Vui lòng điền đầy đủ thông tin." });

  try {
    // If authenticated, fetch user's email/name as fallback
    let finalEmail = email;
    let finalName = name;
    if (req.userId) {
      const [u] = await db.select({ email: usersTable.email, name: usersTable.name })
        .from(usersTable).where(eq(usersTable.id, req.userId));
      if (u) { finalEmail = u.email; finalName = u.name; }
    }

    const [ticket] = await db.insert(supportTicketsTable).values({
      userId: req.userId ?? null,
      email: finalEmail,
      name: finalName,
      subject,
      category: VALID_CATEGORIES.includes(category) ? category : "general",
      message,
      priority: VALID_PRIORITIES.includes(priority) ? priority : "normal",
    }).returning();
    res.status(201).json(ticket);
  } catch (err) {
    logger.error({ err }, "Failed to create support ticket");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// ── GET /api/support/tickets (user's own) ─────────────────────────
router.get("/tickets", requireAuth, async (req: AuthRequest, res) => {
  try {
    const tickets = await db.select().from(supportTicketsTable)
      .where(eq(supportTicketsTable.userId, req.userId!))
      .orderBy(desc(supportTicketsTable.createdAt));
    res.json(tickets);
  } catch (err) {
    logger.error({ err }, "Failed to list user tickets");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// ── GET /api/support/tickets/:id ──────────────────────────────────
router.get("/tickets/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = parseInt(req.params.id);
  try {
    const [ticket] = await db.select().from(supportTicketsTable)
      .where(and(eq(supportTicketsTable.id, id), eq(supportTicketsTable.userId, req.userId!)));
    if (!ticket) return res.status(404).json({ message: "Không tìm thấy" });
    res.json(ticket);
  } catch (err) {
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// ── ADMIN: GET /api/support/admin/tickets ─────────────────────────
router.get("/admin/tickets", requireAuth, async (req: AuthRequest, res) => {
  if (req.userRole !== "admin") return res.status(403).json({ message: "Không có quyền" });
  const { status, priority, category, q, page = "1", limit = "20" } = req.query as Record<string, string>;
  try {
    const conditions: any[] = [];
    if (status && VALID_STATUSES.includes(status)) conditions.push(eq(supportTicketsTable.status, status));
    if (priority && VALID_PRIORITIES.includes(priority)) conditions.push(eq(supportTicketsTable.priority, priority));
    if (category && VALID_CATEGORIES.includes(category)) conditions.push(eq(supportTicketsTable.category, category));
    if (q) conditions.push(or(ilike(supportTicketsTable.subject, `%${q}%`), ilike(supportTicketsTable.email, `%${q}%`), ilike(supportTicketsTable.message, `%${q}%`)));

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const where = conditions.length ? and(...conditions) : undefined;

    const [tickets, countResult] = await Promise.all([
      db.select().from(supportTicketsTable).where(where)
        .orderBy(desc(supportTicketsTable.createdAt)).limit(parseInt(limit)).offset(offset),
      db.select({ count: sql<number>`count(*)` }).from(supportTicketsTable).where(where),
    ]);

    res.json({ tickets, total: Number(countResult[0]?.count ?? 0), page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    logger.error({ err }, "Failed to list admin support tickets");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// ── ADMIN: PATCH /api/support/admin/tickets/:id ───────────────────
router.patch("/admin/tickets/:id", requireAuth, async (req: AuthRequest, res) => {
  if (req.userRole !== "admin") return res.status(403).json({ message: "Không có quyền" });
  const id = parseInt(req.params.id);
  const { status, priority, adminNote } = req.body;
  try {
    const [existing] = await db.select().from(supportTicketsTable).where(eq(supportTicketsTable.id, id));
    if (!existing) return res.status(404).json({ message: "Không tìm thấy" });
    const [updated] = await db.update(supportTicketsTable).set({
      status: status && VALID_STATUSES.includes(status) ? status : existing.status,
      priority: priority && VALID_PRIORITIES.includes(priority) ? priority : existing.priority,
      adminNote: adminNote !== undefined ? adminNote : existing.adminNote,
      adminId: req.userId,
      updatedAt: new Date(),
    }).where(eq(supportTicketsTable.id, id)).returning();
    res.json(updated);
  } catch (err) {
    logger.error({ err }, "Failed to update support ticket");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// ── ADMIN: GET stats ──────────────────────────────────────────────
router.get("/admin/stats", requireAuth, async (req: AuthRequest, res) => {
  if (req.userRole !== "admin") return res.status(403).json({ message: "Không có quyền" });
  try {
    const rows = await db.select({ status: supportTicketsTable.status, count: sql<number>`count(*)` })
      .from(supportTicketsTable).groupBy(supportTicketsTable.status);
    const stats = Object.fromEntries(rows.map(r => [r.status, Number(r.count)]));
    res.json({ open: 0, in_progress: 0, resolved: 0, closed: 0, ...stats });
  } catch (err) {
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

export default router;
