import { pgTable, serial, integer, text, numeric, boolean, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const savedProductsTable = pgTable("saved_products", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  title: text("title"),
  url: text("url").notNull(),
  imageUrl: text("image_url"),
  price: numeric("price", { precision: 15, scale: 2 }),
  platform: text("platform").notNull().default("unknown"),
  notes: text("notes"),
  tag: text("tag"),
  isPurchased: boolean("is_purchased").notNull().default(false),
  cashbackPercent: numeric("cashback_percent", { precision: 5, scale: 2 }).notNull().default("12"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type SavedProduct = typeof savedProductsTable.$inferSelect;
