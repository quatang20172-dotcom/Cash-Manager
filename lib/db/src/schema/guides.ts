import { pgTable, serial, integer, text, boolean, timestamp } from "drizzle-orm/pg-core";

export const guidesTable = pgTable("guides", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  slug: text("slug").notNull().unique(),
  content: text("content").notNull().default(""),
  excerpt: text("excerpt"),
  icon: text("icon").notNull().default("📖"),
  category: text("category").notNull().default("bat-dau"),
  coverImageUrl: text("cover_image_url"),
  order: integer("order").notNull().default(0),
  status: text("status").notNull().default("published"), // published | draft
  readingTimeMinutes: integer("reading_time_minutes").default(3),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const faqsTable = pgTable("faqs", {
  id: serial("id").primaryKey(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  category: text("category").notNull().default("tong-quan"),
  order: integer("order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Guide = typeof guidesTable.$inferSelect;
export type Faq = typeof faqsTable.$inferSelect;
