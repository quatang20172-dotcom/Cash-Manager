import { pgTable, serial, numeric, timestamp, pgEnum, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const commissionTierPlatformEnum = pgEnum("commission_tier_platform", ["shopee", "lazada", "tiktok"]);

export const commissionTiersTable = pgTable("commission_tiers", {
  id: serial("id").primaryKey(),
  platform: commissionTierPlatformEnum("platform").notNull().unique(),
  totalPercent: numeric("total_percent", { precision: 5, scale: 2 }).notNull(),
  systemPercent: numeric("system_percent", { precision: 5, scale: 2 }).notNull().default("0"),
  refL1Percent: numeric("ref_l1_percent", { precision: 5, scale: 2 }).notNull().default("0"),
  refL2Percent: numeric("ref_l2_percent", { precision: 5, scale: 2 }).notNull().default("0"),
  endUserPercent: numeric("end_user_percent", { precision: 5, scale: 2 }).notNull().default("0"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (t) => ({
  // total_percent = informational reference rate from platform (e.g. Shopee ~12%); not validated against shares.
  // The 4 *_percent columns are SHARES of the actual commission received from a sale and MUST sum to 100.
  rangeChk: check("commission_tiers_range_chk", sql`
    ${t.totalPercent} >= 0 AND ${t.totalPercent} <= 100 AND
    ${t.systemPercent} >= 0 AND ${t.systemPercent} <= 100 AND
    ${t.refL1Percent} >= 0 AND ${t.refL1Percent} <= 100 AND
    ${t.refL2Percent} >= 0 AND ${t.refL2Percent} <= 100 AND
    ${t.endUserPercent} >= 0 AND ${t.endUserPercent} <= 100
  `),
  sumChk: check("commission_tiers_sum_chk", sql`
    ABS((${t.systemPercent} + ${t.refL1Percent} + ${t.refL2Percent} + ${t.endUserPercent}) - 100) <= 0.01
  `),
}));

export type CommissionTier = typeof commissionTiersTable.$inferSelect;
