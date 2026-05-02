import { Router } from "express";
import { db, guidesTable, faqsTable } from "@workspace/db";
import { eq, asc, and } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router = Router();

function adminOnly(req: AuthRequest, res: any): boolean {
  if (req.userRole !== "admin") { res.status(403).json({ message: "Không có quyền" }); return false; }
  return true;
}

function toSlug(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d").replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").slice(0, 100);
}

// ── PUBLIC GUIDES ─────────────────────────────────────────────────

router.get("/", async (_req, res) => {
  try {
    const guides = await db.select().from(guidesTable)
      .where(eq(guidesTable.status, "published"))
      .orderBy(asc(guidesTable.order), asc(guidesTable.id));
    res.json(guides);
  } catch (err) {
    logger.error({ err }, "Failed to list guides");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

router.get("/:slug", async (req, res) => {
  try {
    const [guide] = await db.select().from(guidesTable)
      .where(and(eq(guidesTable.slug, req.params.slug), eq(guidesTable.status, "published")));
    if (!guide) return res.status(404).json({ message: "Không tìm thấy" });
    res.json(guide);
  } catch (err) {
    logger.error({ err }, "Failed to get guide");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// ── PUBLIC FAQs ───────────────────────────────────────────────────

router.get("/faqs/list", async (_req, res) => {
  try {
    const faqs = await db.select().from(faqsTable)
      .where(eq(faqsTable.isActive, true))
      .orderBy(asc(faqsTable.category), asc(faqsTable.order));
    res.json(faqs);
  } catch (err) {
    logger.error({ err }, "Failed to list FAQs");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// ── ADMIN GUIDES ──────────────────────────────────────────────────

router.get("/admin/guides", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  try {
    const guides = await db.select().from(guidesTable).orderBy(asc(guidesTable.order), asc(guidesTable.id));
    res.json(guides);
  } catch (err) {
    logger.error({ err }, "Failed to list admin guides");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

router.get("/admin/guides/:id", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  try {
    const [g] = await db.select().from(guidesTable).where(eq(guidesTable.id, parseInt(req.params.id)));
    if (!g) return res.status(404).json({ message: "Không tìm thấy" });
    res.json(g);
  } catch (err) {
    logger.error({ err }, "Failed to get admin guide");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

router.post("/admin/guides", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  try {
    const { title, content, excerpt, icon, category, coverImageUrl, order, status } = req.body;
    const slug = toSlug(title) + "-" + Date.now().toString(36);
    const words = (content ?? "").trim().split(/\s+/).length;
    const readingTime = Math.max(1, Math.round(words / 200));
    const [created] = await db.insert(guidesTable).values({
      title, slug, content: content ?? "", excerpt, icon: icon ?? "📖",
      category: category ?? "bat-dau", coverImageUrl: coverImageUrl ?? null,
      order: order ?? 0, status: status ?? "published", readingTimeMinutes: readingTime,
    }).returning();
    res.status(201).json(created);
  } catch (err) {
    logger.error({ err }, "Failed to create guide");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

router.put("/admin/guides/:id", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  const id = parseInt(req.params.id);
  try {
    const [existing] = await db.select().from(guidesTable).where(eq(guidesTable.id, id));
    if (!existing) return res.status(404).json({ message: "Không tìm thấy" });
    const { title, content, excerpt, icon, category, coverImageUrl, order, status } = req.body;
    const words = (content ?? existing.content).trim().split(/\s+/).length;
    const readingTime = Math.max(1, Math.round(words / 200));
    const [updated] = await db.update(guidesTable).set({
      title: title ?? existing.title,
      content: content ?? existing.content,
      excerpt: excerpt !== undefined ? excerpt : existing.excerpt,
      icon: icon ?? existing.icon,
      category: category ?? existing.category,
      coverImageUrl: coverImageUrl !== undefined ? coverImageUrl : existing.coverImageUrl,
      order: order !== undefined ? order : existing.order,
      status: status ?? existing.status,
      readingTimeMinutes: readingTime,
      updatedAt: new Date(),
    }).where(eq(guidesTable.id, id)).returning();
    res.json(updated);
  } catch (err) {
    logger.error({ err }, "Failed to update guide");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

router.delete("/admin/guides/:id", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  try {
    await db.delete(guidesTable).where(eq(guidesTable.id, parseInt(req.params.id)));
    res.status(204).send();
  } catch (err) {
    logger.error({ err }, "Failed to delete guide");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// ── ADMIN FAQs ────────────────────────────────────────────────────

router.get("/admin/faqs", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  try {
    const faqs = await db.select().from(faqsTable).orderBy(asc(faqsTable.category), asc(faqsTable.order));
    res.json(faqs);
  } catch (err) {
    logger.error({ err }, "Failed to list admin FAQs");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

router.post("/admin/faqs", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  try {
    const { question, answer, category, order } = req.body;
    const [created] = await db.insert(faqsTable).values({
      question, answer, category: category ?? "tong-quan", order: order ?? 0,
    }).returning();
    res.status(201).json(created);
  } catch (err) {
    logger.error({ err }, "Failed to create FAQ");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

router.put("/admin/faqs/:id", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  const id = parseInt(req.params.id);
  try {
    const [existing] = await db.select().from(faqsTable).where(eq(faqsTable.id, id));
    if (!existing) return res.status(404).json({ message: "Không tìm thấy" });
    const [updated] = await db.update(faqsTable).set({
      question: req.body.question ?? existing.question,
      answer: req.body.answer ?? existing.answer,
      category: req.body.category ?? existing.category,
      order: req.body.order !== undefined ? req.body.order : existing.order,
      isActive: req.body.isActive !== undefined ? req.body.isActive : existing.isActive,
    }).where(eq(faqsTable.id, id)).returning();
    res.json(updated);
  } catch (err) {
    logger.error({ err }, "Failed to update FAQ");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

router.delete("/admin/faqs/:id", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  try {
    await db.delete(faqsTable).where(eq(faqsTable.id, parseInt(req.params.id)));
    res.status(204).send();
  } catch (err) {
    logger.error({ err }, "Failed to delete FAQ");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

export default router;
