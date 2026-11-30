import { Router } from "express";
import { db, blogPostsTable, blogCategoriesTable, usersTable } from "@workspace/db";
import { eq, desc, and, sql, asc } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";
import OpenAI from "openai";

const router = Router();

const openai = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL && process.env.AI_INTEGRATIONS_OPENAI_API_KEY ? new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
}) : null;

function adminOnly(req: AuthRequest, res: any): boolean {
  if (req.userRole !== "admin") { res.status(403).json({ message: "Không có quyền" }); return false; }
  return true;
}

function toSlug(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 100);
}

function calcReadingTime(content: string): number {
  const words = content.trim().split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
}

// ── PUBLIC ──────────────────────────────────────────────────────

router.get("/categories", async (_req, res) => {
  try {
    const cats = await db.select().from(blogCategoriesTable).orderBy(asc(blogCategoriesTable.name));
    res.json(cats);
  } catch (err) {
    logger.error({ err }, "Failed to get blog categories");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

router.get("/posts", async (req, res) => {
  try {
    const { category, limit = "12", offset = "0" } = req.query as Record<string, string>;
    const lim = Math.min(parseInt(limit) || 12, 50);
    const off = parseInt(offset) || 0;

    const conditions = [eq(blogPostsTable.status, "published")];
    if (category) {
      const [cat] = await db.select({ id: blogCategoriesTable.id }).from(blogCategoriesTable).where(eq(blogCategoriesTable.slug, category));
      if (cat) conditions.push(eq(blogPostsTable.categoryId, cat.id));
    }

    const posts = await db
      .select({
        id: blogPostsTable.id,
        title: blogPostsTable.title,
        slug: blogPostsTable.slug,
        excerpt: blogPostsTable.excerpt,
        coverImageUrl: blogPostsTable.coverImageUrl,
        publishedAt: blogPostsTable.publishedAt,
        viewCount: blogPostsTable.viewCount,
        categoryId: blogPostsTable.categoryId,
        readingTimeMinutes: blogPostsTable.readingTimeMinutes,
        authorName: usersTable.name,
      })
      .from(blogPostsTable)
      .leftJoin(usersTable, eq(blogPostsTable.authorId, usersTable.id))
      .where(and(...conditions))
      .orderBy(desc(blogPostsTable.publishedAt))
      .limit(lim)
      .offset(off);

    const [countRow] = await db.select({ count: sql<number>`count(*)::int` }).from(blogPostsTable).where(and(...conditions));
    res.json({ posts, total: countRow?.count ?? 0 });
  } catch (err) {
    logger.error({ err }, "Failed to list blog posts");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

router.get("/posts/:slug", async (req, res) => {
  try {
    const [post] = await db
      .select({
        id: blogPostsTable.id,
        title: blogPostsTable.title,
        slug: blogPostsTable.slug,
        content: blogPostsTable.content,
        excerpt: blogPostsTable.excerpt,
        coverImageUrl: blogPostsTable.coverImageUrl,
        status: blogPostsTable.status,
        publishedAt: blogPostsTable.publishedAt,
        viewCount: blogPostsTable.viewCount,
        categoryId: blogPostsTable.categoryId,
        seoTitle: blogPostsTable.seoTitle,
        seoDescription: blogPostsTable.seoDescription,
        seoKeywords: blogPostsTable.seoKeywords,
        ogImageUrl: blogPostsTable.ogImageUrl,
        readingTimeMinutes: blogPostsTable.readingTimeMinutes,
        authorName: usersTable.name,
      })
      .from(blogPostsTable)
      .leftJoin(usersTable, eq(blogPostsTable.authorId, usersTable.id))
      .where(and(eq(blogPostsTable.slug, req.params.slug), eq(blogPostsTable.status, "published")));

    if (!post) return res.status(404).json({ message: "Bài viết không tồn tại" });

    await db.update(blogPostsTable).set({ viewCount: post.viewCount + 1 }).where(eq(blogPostsTable.id, post.id));

    let category = null;
    if (post.categoryId) {
      const [cat] = await db.select().from(blogCategoriesTable).where(eq(blogCategoriesTable.id, post.categoryId));
      category = cat;
    }

    res.json({ ...post, category });
  } catch (err) {
    logger.error({ err }, "Failed to get blog post");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// ── AI SEO ────────────────────────────────────────────────────────

router.post("/admin/ai-seo", requireAuth, async (req: AuthRequest, res) => {
  if (!openai) {
    res.status(503).json({
      code: "AI_NOT_CONFIGURED",
      message: "Tính năng AI chưa được cấu hình. Các chức năng khác vẫn hoạt động bình thường.",
    });
    return;
  }
  if (!adminOnly(req, res)) return;
  try {
    const { title, content, category } = req.body;
    if (!title && !content) return res.status(400).json({ message: "Cần title hoặc content" });

    const wordCount = (content ?? "").trim().split(/\s+/).length;
    const readingTime = Math.max(1, Math.round(wordCount / 200));

    const prompt = `Bạn là chuyên gia SEO cho website cashback & MMO Việt Nam tên ShopeeCash MMO.

Hãy phân tích bài viết blog sau và tạo ra các thông tin SEO tối ưu:

TIÊU ĐỀ BÀI: ${title ?? ""}
${category ? `DANH MỤC: ${category}` : ""}
NỘI DUNG (tóm tắt): ${(content ?? "").slice(0, 1500)}...

Yêu cầu output JSON với format CHÍNH XÁC sau (không thêm text ngoài JSON):
{
  "seoTitle": "tiêu đề SEO tối ưu, 50-60 ký tự, chứa từ khóa chính",
  "seoDescription": "mô tả meta, 140-160 ký tự, hấp dẫn người dùng click, chứa từ khóa",
  "keywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5"],
  "suggestions": [
    "gợi ý cải thiện SEO 1",
    "gợi ý cải thiện SEO 2",
    "gợi ý cải thiện SEO 3"
  ],
  "readabilityScore": 85,
  "readabilityNote": "nhận xét về độ dễ đọc"
}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      max_completion_tokens: 800,
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const stripped = raw.replace(/```(?:json)?\n?/g, "").replace(/```/g, "").trim();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(stripped);
    } catch {
      const jsonMatch = stripped.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try { parsed = JSON.parse(jsonMatch[0]); } catch { /* leave parsed empty */ }
      }
    }
    logger.info({ raw, parsed }, "AI SEO raw response");

    res.json({
      seoTitle: parsed.seoTitle ?? title,
      seoDescription: parsed.seoDescription ?? "",
      keywords: parsed.keywords ?? [],
      suggestions: parsed.suggestions ?? [],
      readabilityScore: parsed.readabilityScore ?? 0,
      readabilityNote: parsed.readabilityNote ?? "",
      readingTimeMinutes: readingTime,
    });
  } catch (err) {
    logger.error({ err }, "AI SEO failed");
    res.status(500).json({ message: "AI SEO gặp lỗi, vui lòng thử lại" });
  }
});

// ── ADMIN POSTS ───────────────────────────────────────────────────

router.get("/admin/posts", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  try {
    const { status } = req.query as { status?: string };
    const conditions = status && status !== "all" ? [eq(blogPostsTable.status, status)] : [];

    const posts = await db
      .select({
        id: blogPostsTable.id,
        title: blogPostsTable.title,
        slug: blogPostsTable.slug,
        status: blogPostsTable.status,
        viewCount: blogPostsTable.viewCount,
        categoryId: blogPostsTable.categoryId,
        publishedAt: blogPostsTable.publishedAt,
        createdAt: blogPostsTable.createdAt,
        updatedAt: blogPostsTable.updatedAt,
        readingTimeMinutes: blogPostsTable.readingTimeMinutes,
        seoTitle: blogPostsTable.seoTitle,
        authorName: usersTable.name,
      })
      .from(blogPostsTable)
      .leftJoin(usersTable, eq(blogPostsTable.authorId, usersTable.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(blogPostsTable.updatedAt));

    res.json(posts);
  } catch (err) {
    logger.error({ err }, "Failed to list admin blog posts");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

router.get("/admin/posts/:id", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  try {
    const [post] = await db.select().from(blogPostsTable).where(eq(blogPostsTable.id, parseInt(req.params.id)));
    if (!post) return res.status(404).json({ message: "Không tìm thấy" });
    res.json(post);
  } catch (err) {
    logger.error({ err }, "Failed to get admin blog post");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

router.post("/admin/posts", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  try {
    const { title, content, excerpt, coverImageUrl, categoryId, status, seoTitle, seoDescription, seoKeywords, ogImageUrl } = req.body;
    const slug = toSlug(title) + "-" + Date.now().toString(36);
    const isPublishing = status === "published";
    const readingTime = calcReadingTime(content ?? "");

    const [created] = await db.insert(blogPostsTable).values({
      title, slug,
      content: content ?? "",
      excerpt: excerpt ?? null,
      coverImageUrl: coverImageUrl ?? null,
      categoryId: categoryId ?? null,
      authorId: req.userId!,
      status: status ?? "draft",
      publishedAt: isPublishing ? new Date() : null,
      seoTitle: seoTitle ?? null,
      seoDescription: seoDescription ?? null,
      seoKeywords: seoKeywords ?? null,
      ogImageUrl: ogImageUrl ?? null,
      readingTimeMinutes: readingTime,
    }).returning();

    res.status(201).json(created);
  } catch (err) {
    logger.error({ err }, "Failed to create blog post");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

router.put("/admin/posts/:id", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  const id = parseInt(req.params.id);
  try {
    const [existing] = await db.select().from(blogPostsTable).where(eq(blogPostsTable.id, id));
    if (!existing) return res.status(404).json({ message: "Không tìm thấy" });

    const { title, content, excerpt, coverImageUrl, categoryId, status, seoTitle, seoDescription, seoKeywords, ogImageUrl } = req.body;
    const isPublishing = status === "published" && existing.status !== "published";
    const readingTime = content ? calcReadingTime(content) : existing.readingTimeMinutes ?? 0;

    const [updated] = await db.update(blogPostsTable)
      .set({
        title: title ?? existing.title,
        content: content ?? existing.content,
        excerpt: excerpt !== undefined ? excerpt : existing.excerpt,
        coverImageUrl: coverImageUrl !== undefined ? coverImageUrl : existing.coverImageUrl,
        categoryId: categoryId !== undefined ? categoryId : existing.categoryId,
        status: status ?? existing.status,
        publishedAt: isPublishing ? new Date() : existing.publishedAt,
        seoTitle: seoTitle !== undefined ? seoTitle : existing.seoTitle,
        seoDescription: seoDescription !== undefined ? seoDescription : existing.seoDescription,
        seoKeywords: seoKeywords !== undefined ? seoKeywords : existing.seoKeywords,
        ogImageUrl: ogImageUrl !== undefined ? ogImageUrl : existing.ogImageUrl,
        readingTimeMinutes: readingTime,
        updatedAt: new Date(),
      })
      .where(eq(blogPostsTable.id, id))
      .returning();

    res.json(updated);
  } catch (err) {
    logger.error({ err }, "Failed to update blog post");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

router.delete("/admin/posts/:id", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  try {
    await db.delete(blogPostsTable).where(eq(blogPostsTable.id, parseInt(req.params.id)));
    res.status(204).send();
  } catch (err) {
    logger.error({ err }, "Failed to delete blog post");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// ── CATEGORIES ADMIN ─────────────────────────────────────────────

router.get("/admin/categories", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  try {
    const cats = await db.select().from(blogCategoriesTable).orderBy(asc(blogCategoriesTable.name));
    res.json(cats);
  } catch (err) {
    logger.error({ err }, "Failed to list admin categories");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

router.post("/admin/categories", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  try {
    const { name, description, color } = req.body;
    const slug = toSlug(name);
    const [created] = await db.insert(blogCategoriesTable).values({ name, slug, description, color }).returning();
    res.status(201).json(created);
  } catch (err) {
    logger.error({ err }, "Failed to create category");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

router.put("/admin/categories/:id", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  const id = parseInt(req.params.id);
  try {
    const [updated] = await db.update(blogCategoriesTable).set(req.body).where(eq(blogCategoriesTable.id, id)).returning();
    if (!updated) return res.status(404).json({ message: "Không tìm thấy" });
    res.json(updated);
  } catch (err) {
    logger.error({ err }, "Failed to update category");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

router.delete("/admin/categories/:id", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  try {
    await db.delete(blogCategoriesTable).where(eq(blogCategoriesTable.id, parseInt(req.params.id)));
    res.status(204).send();
  } catch (err) {
    logger.error({ err }, "Failed to delete category");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

export default router;
