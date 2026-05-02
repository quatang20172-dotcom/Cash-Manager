import { pgTable, serial, integer, text, boolean, timestamp, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const rewardItemsTable = pgTable("reward_items", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  xpCost: integer("xp_cost").notNull(),
  roleTarget: text("role_target").notNull().default("all"), // all | shopper | seller
  itemType: text("item_type").notNull().default("voucher"), // badge | voucher | feature | cosmetic | spin_ticket
  stock: integer("stock"),               // null = unlimited
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  iconEmoji: text("icon_emoji"),
  metadata: text("metadata"),            // JSON string for extra info
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const rewardRedemptionsTable = pgTable("reward_redemptions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  itemId: integer("item_id").notNull().references(() => rewardItemsTable.id),
  xpSpent: integer("xp_spent").notNull(),
  status: text("status").notNull().default("fulfilled"), // fulfilled | pending | cancelled
  note: text("note"),
  redeemedAt: timestamp("redeemed_at").defaultNow().notNull(),
}, (t) => ({
  userIdx: index("reward_redemptions_user_idx").on(t.userId),
  itemIdx: index("reward_redemptions_item_idx").on(t.itemId),
}));

export type RewardItem = typeof rewardItemsTable.$inferSelect;
export type RewardRedemption = typeof rewardRedemptionsTable.$inferSelect;
