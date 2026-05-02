import { pgTable, serial, text, boolean, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const fakeNotificationsTable = pgTable("fake_notifications", {
  id: serial("id").primaryKey(),
  type: text("type").notNull().default("cashback_received"), // cashback_received | link_created | withdrawal | new_user
  template: text("template").notNull(), // Supports {name} {amount} {platform}
  platform: text("platform"), // shopee | lazada | tiktok | null = random
  amountMin: integer("amount_min").notNull().default(5000),
  amountMax: integer("amount_max").notNull().default(150000),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const fakeNotificationSettingsTable = pgTable("fake_notification_settings", {
  id: serial("id").primaryKey(),
  isEnabled: boolean("is_enabled").notNull().default(true),
  minDelaySec: integer("min_delay_sec").notNull().default(8),
  maxDelaySec: integer("max_delay_sec").notNull().default(30),
  maxPerSession: integer("max_per_session").notNull().default(15),
  activeHourStart: integer("active_hour_start").notNull().default(7),
  activeHourEnd: integer("active_hour_end").notNull().default(23),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertFakeNotificationSchema = createInsertSchema(fakeNotificationsTable).omit({ id: true, createdAt: true });
export type InsertFakeNotification = z.infer<typeof insertFakeNotificationSchema>;
export type FakeNotification = typeof fakeNotificationsTable.$inferSelect;
export type FakeNotificationSettings = typeof fakeNotificationSettingsTable.$inferSelect;
