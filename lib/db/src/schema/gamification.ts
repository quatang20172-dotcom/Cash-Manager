import { pgTable, serial, integer, text, boolean, timestamp, date } from "drizzle-orm/pg-core";

export const userGamificationTable = pgTable("user_gamification", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  xp: integer("xp").notNull().default(0),
  level: integer("level").notNull().default(1),
  coins: integer("coins").notNull().default(0),
  streakDays: integer("streak_days").notNull().default(0),
  maxStreak: integer("max_streak").notNull().default(0),
  lastCheckinDate: date("last_checkin_date"),
  spinTickets: integer("spin_tickets").notNull().default(1),
  totalCheckins: integer("total_checkins").notNull().default(0),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const missionTemplatesTable = pgTable("mission_templates", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  type: text("type").notNull().default("daily"), // daily | weekly
  category: text("category").notNull(), // link | checkin | spin | cashback | share | promo | custom
  targetValue: integer("target_value").notNull().default(1),
  rewardXp: integer("reward_xp").notNull().default(50),
  rewardCoins: integer("reward_coins").notNull().default(30),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  targetRole: text("target_role").notNull().default("all"), // all | shopper | seller
  ctaUrl: text("cta_url"),               // optional link button (e.g. https://shopee.vn/...)
  ctaLabel: text("cta_label"),           // button label (e.g. "Mở Shopee", "Chia sẻ Facebook")
  instructions: text("instructions"),    // detailed step-by-step guide (markdown-ish, plain text shown with line breaks)
  iconEmoji: text("icon_emoji"),         // optional override emoji per mission
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const userDailyMissionsTable = pgTable("user_daily_missions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  missionTemplateId: integer("mission_template_id").notNull(),
  date: date("date").notNull(),
  progress: integer("progress").notNull().default(0),
  isCompleted: boolean("is_completed").notNull().default(false),
  isClaimed: boolean("is_claimed").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const spinResultsTable = pgTable("spin_results", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  rewardType: text("reward_type").notNull(), // xp | coins | spin
  rewardValue: integer("reward_value").notNull(),
  rewardLabel: text("reward_label").notNull(),
  spinDate: date("spin_date").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type UserGamification = typeof userGamificationTable.$inferSelect;
export type MissionTemplate = typeof missionTemplatesTable.$inferSelect;
export type UserDailyMission = typeof userDailyMissionsTable.$inferSelect;
export type SpinResult = typeof spinResultsTable.$inferSelect;
