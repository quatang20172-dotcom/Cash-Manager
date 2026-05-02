import { pgTable, serial, integer, text, timestamp, boolean, numeric, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const admin2faSessionsTable = pgTable("admin_2fa_sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  sessionToken: text("session_token").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
}, (t) => ({
  userIdx: index("admin_2fa_sessions_user_idx").on(t.userId),
}));

export const autoPayoutSettingsTable = pgTable("auto_payout_settings", {
  id: integer("id").primaryKey().default(1),
  enabled: boolean("enabled").notNull().default(false),
  maxAmountPerTx: numeric("max_amount_per_tx", { precision: 15, scale: 2 }).notNull().default("500000"),
  dailyTotalLimit: numeric("daily_total_limit", { precision: 15, scale: 2 }).notNull().default("5000000"),
  allowedAccountTypes: text("allowed_account_types").array().notNull().default(["momo", "zalopay"]),
  minAccountAgeDays: integer("min_account_age_days").notNull().default(7),
  requireTwoFaForChanges: boolean("require_two_fa_for_changes").notNull().default(true),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  updatedBy: integer("updated_by").references(() => usersTable.id),
});

export type Admin2faSession = typeof admin2faSessionsTable.$inferSelect;
export type AutoPayoutSettings = typeof autoPayoutSettingsTable.$inferSelect;
