import { pgTable, serial, integer, text, numeric, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { sellerLinkPlatformEnum } from "./seller_shop_links";

export const priceWatchStatusEnum = pgEnum("price_watch_status", ["active", "triggered", "expired"]);

export const priceWatchesTable = pgTable("price_watches", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  productUrl: text("product_url").notNull(),
  productTitle: text("product_title").notNull(),
  productImageUrl: text("product_image_url"),
  platform: sellerLinkPlatformEnum("platform").notNull(),
  targetPrice: numeric("target_price", { precision: 15, scale: 2 }).notNull(),
  currentPrice: numeric("current_price", { precision: 15, scale: 2 }),
  status: priceWatchStatusEnum("status").notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  triggeredAt: timestamp("triggered_at"),
  lastCheckedAt: timestamp("last_checked_at"),
});

export type PriceWatch = typeof priceWatchesTable.$inferSelect;
