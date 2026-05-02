import { pgTable, serial, integer, numeric, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const walletsTable = pgTable("wallets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique().references(() => usersTable.id),
  balance: numeric("balance", { precision: 15, scale: 2 }).notNull().default("0"),
  pendingCashback: numeric("pending_cashback", { precision: 15, scale: 2 }).notNull().default("0"),
  confirmedCashback: numeric("confirmed_cashback", { precision: 15, scale: 2 }).notNull().default("0"),
  totalWithdrawn: numeric("total_withdrawn", { precision: 15, scale: 2 }).notNull().default("0"),
  totalEarned: numeric("total_earned", { precision: 15, scale: 2 }).notNull().default("0"),
  referralEarnings: numeric("referral_earnings", { precision: 15, scale: 2 }).notNull().default("0"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertWalletSchema = createInsertSchema(walletsTable).omit({ id: true, updatedAt: true });
export type InsertWallet = z.infer<typeof insertWalletSchema>;
export type Wallet = typeof walletsTable.$inferSelect;
