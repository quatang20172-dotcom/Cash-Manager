import { pgTable, text, integer, timestamp, uniqueIndex, index } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const authSessionsTable = pgTable("auth_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
}, (t) => [index("auth_sessions_user_idx").on(t.userId), index("auth_sessions_expiry_idx").on(t.expiresAt)]);

export const authIdentitiesTable = pgTable("auth_identities", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  provider: text("provider").notNull(),
  subject: text("subject").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("auth_identity_subject_idx").on(t.provider, t.subject),
  uniqueIndex("auth_identity_user_provider_idx").on(t.userId, t.provider),
]);

export const authOauthStatesTable = pgTable("auth_oauth_states", {
  stateHash: text("state_hash").primaryKey(),
  browserHash: text("browser_hash").notNull(),
  verifier: text("verifier").notNull(),
  intent: text("intent").notNull(),
  role: text("role").notNull(),
  referralCode: text("referral_code"),
  userId: integer("user_id").references(() => usersTable.id, { onDelete: "cascade" }),
  sessionHash: text("session_hash"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const authExchangesTable = pgTable("auth_exchanges", {
  codeHash: text("code_hash").primaryKey(),
  browserHash: text("browser_hash").notNull(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
