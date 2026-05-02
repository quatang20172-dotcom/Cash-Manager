import { pgTable, serial, text, numeric, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const couponsTable = pgTable("coupons", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  title: text("title").notNull(),
  description: text("description"),
  shopName: text("shop_name").notNull(),
  platform: text("platform").notNull().default("shopee"),
  discountType: text("discount_type").notNull().default("percent"), // percent | fixed
  discountValue: numeric("discount_value", { precision: 10, scale: 2 }).notNull(),
  minOrderValue: numeric("min_order_value", { precision: 15, scale: 2 }),
  maxDiscount: numeric("max_discount", { precision: 15, scale: 2 }),
  shopeeUrl: text("shopee_url").notNull(),
  productTitle: text("product_title"),
  productImage: text("product_image"),
  productPrice: numeric("product_price", { precision: 15, scale: 2 }),
  originalPrice: numeric("original_price", { precision: 15, scale: 2 }),
  totalSold: integer("total_sold").default(0).notNull(),
  cashbackPercent: numeric("cashback_percent", { precision: 5, scale: 2 }).notNull().default("12"),
  usedCount: integer("used_count").default(0).notNull(),
  maxUses: integer("max_uses"),
  expiresAt: timestamp("expires_at"),
  isActive: boolean("is_active").notNull().default(true),
  isFeatured: boolean("is_featured").notNull().default(false),
  category: text("category"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertCouponSchema = createInsertSchema(couponsTable).omit({ id: true, createdAt: true });
export type InsertCoupon = z.infer<typeof insertCouponSchema>;
export type Coupon = typeof couponsTable.$inferSelect;
