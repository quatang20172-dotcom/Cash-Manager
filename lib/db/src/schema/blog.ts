import { pgTable, serial, integer, text, boolean, timestamp } from "drizzle-orm/pg-core";

export const blogCategoriesTable = pgTable("blog_categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  color: text("color").notNull().default("#f97316"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const blogPostsTable = pgTable("blog_posts", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  slug: text("slug").notNull().unique(),
  content: text("content").notNull().default(""),
  excerpt: text("excerpt"),
  coverImageUrl: text("cover_image_url"),
  status: text("status").notNull().default("draft"), // draft | published | archived
  authorId: integer("author_id").notNull(),
  categoryId: integer("category_id"),
  viewCount: integer("view_count").notNull().default(0),
  publishedAt: timestamp("published_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  // SEO fields
  seoTitle: text("seo_title"),
  seoDescription: text("seo_description"),
  seoKeywords: text("seo_keywords"),
  ogImageUrl: text("og_image_url"),
  readingTimeMinutes: integer("reading_time_minutes").default(0),
});

export type BlogCategory = typeof blogCategoriesTable.$inferSelect;
export type BlogPost = typeof blogPostsTable.$inferSelect;
