import { pgTable, serial, text, timestamp, pgEnum, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const userRoleEnum = pgEnum("user_role", ["shopper", "seller", "admin", "accountant"]);

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  phone: text("phone").unique(),
  role: userRoleEnum("role").notNull().default("shopper"),
  referralCode: text("referral_code").notNull().unique(),
  referredByCode: text("referred_by_code"),
  avatarUrl: text("avatar_url"),
  // Payment accounts
  momoPhone: text("momo_phone"),
  bankName: text("bank_name"),
  bankAccount: text("bank_account"),
  bankOwnerName: text("bank_owner_name"),
  // 2FA (TOTP)
  twoFaEnabled: boolean("two_fa_enabled").notNull().default(false),
  twoFaSecret: text("two_fa_secret"),
  twoFaEnabledAt: timestamp("two_fa_enabled_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({ id: true, createdAt: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
