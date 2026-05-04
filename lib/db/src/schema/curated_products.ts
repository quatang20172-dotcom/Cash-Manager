import { pgTable, serial, integer, text, numeric, boolean, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const curatedProductsTable = pgTable("curated_products", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  imageUrl: text("image_url"),
  originalUrl: text("original_url").notNull(),
  platform: text("platform").notNull().default("shopee"),
  category: text("category"),
  price: numeric("price", { precision: 15, scale: 2 }),
  originalPrice: numeric("original_price", { precision: 15, scale: 2 }),
  cashbackPercent: numeric("cashback_percent", { precision: 5, scale: 2 }).notNull().default("12"),
  badge: text("badge"),
  shopName: text("shop_name"),
  rating: numeric("rating", { precision: 3, scale: 2 }),
  soldCount: integer("sold_count").notNull().default(0),
  isFeatured: boolean("is_featured").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  viewCount: integer("view_count").notNull().default(0),
  affiliateUrl: text("affiliate_url"),
  clickCount: integer("click_count").notNull().default(0),
  createdBy: integer("created_by").references(() => usersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type CuratedProduct = typeof curatedProductsTable.$inferSelect;
