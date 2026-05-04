import { pgTable, serial, integer, text, numeric, timestamp, pgEnum, boolean } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const sellerLinkPlatformEnum = pgEnum("seller_link_platform", ["shopee", "lazada", "tiktok"]);
export const sellerLinkStatusEnum = pgEnum("seller_link_status", ["active", "paused", "deleted"]);
export const sellerLinkSourceEnum = pgEnum("seller_link_source", ["manual", "bulk", "qr"]);

export const sellerShopLinksTable = pgTable("seller_shop_links", {
  id: serial("id").primaryKey(),
  sellerId: integer("seller_id").notNull().references(() => usersTable.id),
  productTitle: text("product_title").notNull(),
  productImageUrl: text("product_image_url"),
  productUrl: text("product_url").notNull(),
  platform: sellerLinkPlatformEnum("platform").notNull().default("shopee"),
  cashbackPercent: numeric("cashback_percent", { precision: 5, scale: 2 }).notNull().default("12"),
  affiliateUrl: text("affiliate_url"),
  shortCode: text("short_code").notNull().unique(),
  clickCount: integer("click_count").notNull().default(0),
  orderCount: integer("order_count").notNull().default(0),
  revenue: numeric("revenue", { precision: 15, scale: 2 }).notNull().default("0"),
  status: sellerLinkStatusEnum("status").notNull().default("active"),
  source: sellerLinkSourceEnum("source"),
  qrClickCount: integer("qr_click_count").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const sellerNotificationsTable = pgTable("seller_notifications", {
  id: serial("id").primaryKey(),
  sellerId: integer("seller_id").notNull().references(() => usersTable.id),
  type: text("type").notNull().default("info"),
  title: text("title").notNull(),
  message: text("message").notNull(),
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type SellerShopLink = typeof sellerShopLinksTable.$inferSelect;
export type SellerNotification = typeof sellerNotificationsTable.$inferSelect;
