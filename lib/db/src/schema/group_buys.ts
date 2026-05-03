import { pgTable, serial, integer, text, numeric, timestamp, pgEnum, uniqueIndex } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { sellerLinkPlatformEnum } from "./seller_shop_links";

export const groupBuyStatusEnum = pgEnum("group_buy_status", ["open", "closed", "fulfilled", "expired"]);

export const groupBuysTable = pgTable("group_buys", {
  id: serial("id").primaryKey(),
  organizerId: integer("organizer_id").notNull().references(() => usersTable.id),
  productUrl: text("product_url").notNull(),
  productTitle: text("product_title").notNull(),
  productImageUrl: text("product_image_url"),
  platform: sellerLinkPlatformEnum("platform").notNull(),
  targetMembers: integer("target_members").notNull().default(5),
  currentMembers: integer("current_members").notNull().default(1),
  bonusMultiplier: numeric("bonus_multiplier", { precision: 4, scale: 2 }).notNull().default("1.5"),
  shareCode: text("share_code").notNull().unique(),
  status: groupBuyStatusEnum("status").notNull().default("open"),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const groupBuyMembersTable = pgTable("group_buy_members", {
  id: serial("id").primaryKey(),
  groupBuyId: integer("group_buy_id").notNull().references(() => groupBuysTable.id),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  joinedAt: timestamp("joined_at").defaultNow().notNull(),
}, (t) => ({
  uniqMember: uniqueIndex("group_buy_member_unique").on(t.groupBuyId, t.userId),
}));

export type GroupBuy = typeof groupBuysTable.$inferSelect;
export type GroupBuyMember = typeof groupBuyMembersTable.$inferSelect;
