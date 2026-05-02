import { pgTable, serial, integer, numeric, text, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const campaignStatusEnum = pgEnum("campaign_status", ["active", "paused", "ended", "draft", "scheduled"]);

export const campaignsTable = pgTable("campaigns", {
  id: serial("id").primaryKey(),
  sellerId: integer("seller_id").notNull().references(() => usersTable.id),
  productTitle: text("product_title").notNull(),
  productImageUrl: text("product_image_url"),
  productUrl: text("product_url").notNull(),
  category: text("category").notNull(),
  originalPrice: numeric("original_price", { precision: 15, scale: 2 }).notNull(),
  cashbackPercent: numeric("cashback_percent", { precision: 5, scale: 2 }).notNull(),
  budget: numeric("budget", { precision: 15, scale: 2 }).notNull(),
  spent: numeric("spent", { precision: 15, scale: 2 }).notNull().default("0"),
  totalOrders: integer("total_orders").notNull().default(0),
  status: campaignStatusEnum("status").notNull().default("active"),
  startDate: timestamp("start_date").defaultNow().notNull(),
  endDate: timestamp("end_date"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertCampaignSchema = createInsertSchema(campaignsTable).omit({ id: true, createdAt: true });
export type InsertCampaign = z.infer<typeof insertCampaignSchema>;
export type Campaign = typeof campaignsTable.$inferSelect;
