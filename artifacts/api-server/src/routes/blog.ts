import { Router } from "express";
import { db, blogPostsTable, blogCategoriesTable, usersTable } from "@workspace/db";
import { eq, desc, and, sql, asc } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router = Router();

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

// ── PUBLIC ──────────────────────────────────────────────────────

// GET /api/blog/categories
router.get("/categories", async (_req, res) => {
  try {
    const cats = await db.select().from(blogCategoriesTable).orderBy(asc(blogCategoriesTable.name));
    res.json(cats);
  } catch (err) {
    logger.error({ err }, "Failed to get blog categories");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// GET /api/blog/posts — list published posts
router.get("/posts", async (req, res) => {
  try {
    const { category, limit = "12", offset = "0", q } = req.query as Record<string, string>;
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

// GET /api/blog/posts/:slug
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
        authorName: usersTable.name,
      })
      .from(blogPostsTable)
      .leftJoin(usersTable, eq(blogPostsTable.authorId, usersTable.id))
      .where(and(eq(blogPostsTable.slug, req.params.slug), eq(blogPostsTable.status, "published")));

    if (!post) return res.status(404).json({ message: "Bài viết không tồn tại" });

    // Increment view count
    await db.update(blogPostsTable)
      .set({ viewCount: post.viewCount + 1 })
      .where(eq(blogPostsTable.id, post.id));

    // Get category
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

// ── ADMIN ────────────────────────────────────────────────────────

// GET /api/blog/admin/posts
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

// GET /api/blog/admin/posts/:id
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

// POST /api/blog/admin/posts
router.post("/admin/posts", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  try {
    const { title, content, excerpt, coverImageUrl, categoryId, status } = req.body;
    const slug = toSlug(title) + "-" + Date.now().toString(36);
    const isPublishing = status === "published";

    const [created] = await db.insert(blogPostsTable).values({
      title,
      slug,
      content: content ?? "",
      excerpt: excerpt ?? null,
      coverImageUrl: coverImageUrl ?? null,
      categoryId: categoryId ?? null,
      authorId: req.userId!,
      status: status ?? "draft",
      publishedAt: isPublishing ? new Date() : null,
    }).returning();

    res.status(201).json(created);
  } catch (err) {
    logger.error({ err }, "Failed to create blog post");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// PUT /api/blog/admin/posts/:id
router.put("/admin/posts/:id", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  const id = parseInt(req.params.id);
  try {
    const [existing] = await db.select().from(blogPostsTable).where(eq(blogPostsTable.id, id));
    if (!existing) return res.status(404).json({ message: "Không tìm thấy" });

    const { title, content, excerpt, coverImageUrl, categoryId, status } = req.body;
    const isPublishing = status === "published" && existing.status !== "published";

    const [updated] = await db.update(blogPostsTable)
      .set({
        title: title ?? existing.title,
        content: content ?? existing.content,
        excerpt: excerpt !== undefined ? excerpt : existing.excerpt,
        coverImageUrl: coverImageUrl !== undefined ? coverImageUrl : existing.coverImageUrl,
        categoryId: categoryId !== undefined ? categoryId : existing.categoryId,
        status: status ?? existing.status,
        publishedAt: isPublishing ? new Date() : existing.publishedAt,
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

// DELETE /api/blog/admin/posts/:id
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
