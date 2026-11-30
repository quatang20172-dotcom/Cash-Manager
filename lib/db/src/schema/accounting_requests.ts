import { pgTable, serial, integer, numeric, text, timestamp, index, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const accountingRequestsTable = pgTable("accounting_requests", {
  id: serial("id").primaryKey(),
  createdBy: integer("created_by").notNull().references(() => usersTable.id),
  title: text("title").notNull(),
  description: text("description").notNull(),
  amount: numeric("amount", { precision: 15, scale: 2 }),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  reviewedBy: integer("reviewed_by").references(() => usersTable.id),
  reviewNote: text("review_note"),
}, (table) => [
  index("accounting_requests_creator_idx").on(table.createdBy, table.createdAt),
  index("accounting_requests_status_idx").on(table.status, table.createdAt),
  check("accounting_requests_status_check", sql`${table.status} IN ('pending', 'approved', 'rejected')`),
  check("accounting_requests_amount_check", sql`${table.amount} IS NULL OR ${table.amount} > 0`),
  check("accounting_requests_review_check", sql`(${table.status} = 'pending' AND ${table.reviewedBy} IS NULL AND ${table.reviewedAt} IS NULL AND ${table.reviewNote} IS NULL) OR (${table.status} <> 'pending' AND ${table.reviewedBy} IS NOT NULL AND ${table.reviewedAt} IS NOT NULL AND ${table.reviewNote} IS NOT NULL AND ${table.reviewedBy} <> ${table.createdBy})`),
]);

export const insertAccountingRequestSchema = createInsertSchema(accountingRequestsTable).omit({
  id: true, status: true, createdAt: true, reviewedAt: true, reviewedBy: true, reviewNote: true,
});
export type InsertAccountingRequest = z.infer<typeof insertAccountingRequestSchema>;
export type AccountingRequest = typeof accountingRequestsTable.$inferSelect;
