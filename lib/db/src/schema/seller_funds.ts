import { pgTable, serial, integer, numeric, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const sellerFundsTable = pgTable("seller_funds", {
  id: serial("id").primaryKey(),
  sellerId: integer("seller_id").notNull().unique().references(() => usersTable.id),
  availableFunds: numeric("available_funds", { precision: 15, scale: 2 }).notNull().default("0"),
  totalDeposited: numeric("total_deposited", { precision: 15, scale: 2 }).notNull().default("0"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const sellerFundDepositsTable = pgTable("seller_fund_deposits", {
  id: serial("id").primaryKey(),
  sellerId: integer("seller_id").notNull().references(() => usersTable.id),
  amount: numeric("amount", { precision: 15, scale: 2 }).notNull(),
  paymentMethod: text("payment_method").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertSellerFundSchema = createInsertSchema(sellerFundsTable).omit({ id: true, updatedAt: true });
export type InsertSellerFund = z.infer<typeof insertSellerFundSchema>;
export type SellerFund = typeof sellerFundsTable.$inferSelect;
