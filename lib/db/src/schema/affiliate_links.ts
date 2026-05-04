import { pgTable, serial, integer, text, numeric, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const affiliateLinksTable = pgTable("affiliate_links", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => usersTable.id),
  phone: text("phone"),
  trackingCode: text("tracking_code").notNull().unique(),
  originalUrl: text("original_url").notNull(),
  shopId: text("shop_id"),
  itemId: text("item_id"),
  productTitle: text("product_title"),
  productImage: text("product_image"),
  productPrice: numeric("product_price", { precision: 15, scale: 2 }),
  shopName: text("shop_name"),
  cashbackPercent: numeric("cashback_percent", { precision: 5, scale: 2 }).notNull().default("12"),
  affiliateUrl: text("affiliate_url"),
  clickCount: integer("click_count").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertAffiliateLinkSchema = createInsertSchema(affiliateLinksTable).omit({ id: true, createdAt: true });
export type InsertAffiliateLink = z.infer<typeof insertAffiliateLinkSchema>;
export type AffiliateLink = typeof affiliateLinksTable.$inferSelect;
