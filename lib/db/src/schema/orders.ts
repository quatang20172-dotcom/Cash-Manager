import { pgTable, serial, integer, numeric, text, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { dealsTable } from "./deals";

export const orderStatusEnum = pgEnum("order_status", ["pending", "approved", "rejected", "completed"]);

export const ordersTable = pgTable("orders", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  dealId: integer("deal_id").notNull().references(() => dealsTable.id),
  dealTitle: text("deal_title").notNull(),
  shopName: text("shop_name").notNull(),
  orderAmount: numeric("order_amount", { precision: 15, scale: 2 }).notNull(),
  cashbackAmount: numeric("cashback_amount", { precision: 15, scale: 2 }).notNull(),
  cashbackPercent: numeric("cashback_percent", { precision: 5, scale: 2 }).notNull(),
  status: orderStatusEnum("status").notNull().default("pending"),
  shopeeOrderId: text("shopee_order_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
});

export const insertOrderSchema = createInsertSchema(ordersTable).omit({ id: true, createdAt: true });
export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type Order = typeof ordersTable.$inferSelect;
