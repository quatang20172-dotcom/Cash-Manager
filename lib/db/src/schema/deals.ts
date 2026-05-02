import { pgTable, serial, text, timestamp, numeric, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const dealsTable = pgTable("deals", {
  id: serial("id").primaryKey(),
  sellerId: integer("seller_id").references(() => usersTable.id),
  title: text("title").notNull(),
  description: text("description"),
  imageUrl: text("image_url"),
  shopName: text("shop_name").notNull(),
  shopImageUrl: text("shop_image_url"),
  originalPrice: numeric("original_price", { precision: 15, scale: 2 }).notNull(),
  discountedPrice: numeric("discounted_price", { precision: 15, scale: 2 }),
  cashbackPercent: numeric("cashback_percent", { precision: 5, scale: 2 }).notNull(),
  category: text("category").notNull(),
  shopeeUrl: text("shopee_url").notNull(),
  isTrending: boolean("is_trending").default(false).notNull(),
  totalOrders: integer("total_orders").default(0).notNull(),
  rating: numeric("rating", { precision: 3, scale: 2 }),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertDealSchema = createInsertSchema(dealsTable).omit({ id: true, createdAt: true });
export type InsertDeal = z.infer<typeof insertDealSchema>;
export type Deal = typeof dealsTable.$inferSelect;
