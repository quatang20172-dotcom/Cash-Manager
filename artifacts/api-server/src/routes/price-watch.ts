import { Router } from "express";
import { db, priceWatchesTable, sellerNotificationsTable } from "@workspace/db";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { requireAuth, requireSeller, AuthRequest } from "../middlewares/auth";
import { Response } from "express";

const router = Router();

const PLATFORM_DOMAINS: Record<string, string[]> = {
  shopee: ["shopee.vn", "shopee.sg", "shopee.co.id", "shopee.com.my", "shopee.com.ph", "shopee.co.th", "shp.ee", "sh.shopee.vn", "s.shopee.vn"],
  lazada: ["lazada.vn", "lazada.sg", "lazada.com.my", "lazada.co.id", "lazada.co.th", "lazada.com.ph", "s.lazada.vn", "s.lazada.com.my", "s.lazada.co.th", "s.lazada.com.ph", "pages.lazada.vn"],
  tiktok: ["tiktok.com", "www.tiktok.com", "m.tiktok.com", "vt.tiktok.com", "vm.tiktok.com", "shop.tiktok.com"],
};

function detectPlatform(url: string): "shopee" | "lazada" | "tiktok" | null {
  try {
    const host = new URL(url).hostname.toLowerCase();
    for (const [p, domains] of Object.entries(PLATFORM_DOMAINS)) {
      if (domains.some(d => host === d || host.endsWith("." + d))) {
        return p as "shopee" | "lazada" | "tiktok";
      }
    }
    return null;
  } catch { return null; }
}

const CreateBody = z.object({
  productUrl: z.string().url(),
  productTitle: z.string().min(2).max(200),
  productImageUrl: z.string().url().optional().nullable(),
  targetPrice: z.number().positive().max(1_000_000_000),
  currentPrice: z.number().nonnegative().max(1_000_000_000).optional(),
});

router.get("/", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const items = await db.select()
    .from(priceWatchesTable)
    .where(eq(priceWatchesTable.userId, req.userId!))
    .orderBy(desc(priceWatchesTable.createdAt));
  res.json(items);
});

router.post("/", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const parsed = CreateBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ message: "Dữ liệu không hợp lệ", errors: parsed.error.issues }); return; }
  const { productUrl, productTitle, productImageUrl, targetPrice, currentPrice } = parsed.data;
  const platform = detectPlatform(productUrl);
  if (!platform) { res.status(400).json({ message: "URL không thuộc sàn nào được hỗ trợ" }); return; }
  const [created] = await db.insert(priceWatchesTable).values({
    userId: req.userId!,
    productUrl,
    productTitle,
    productImageUrl: productImageUrl || null,
    platform,
    targetPrice: String(targetPrice),
    currentPrice: currentPrice != null ? String(currentPrice) : null,
  }).returning();
  res.status(201).json(created);
});

router.delete("/:id", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(400).json({ message: "ID không hợp lệ" }); return; }
  const result = await db.delete(priceWatchesTable)
    .where(and(eq(priceWatchesTable.id, id), eq(priceWatchesTable.userId, req.userId!)))
    .returning({ id: priceWatchesTable.id });
  if (result.length === 0) { res.status(404).json({ message: "Không tìm thấy" }); return; }
  res.json({ message: "Đã xoá" });
});

// Demo/manual trigger — simulate "đã đến giá mục tiêu"
router.post("/:id/trigger", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(400).json({ message: "ID không hợp lệ" }); return; }
  const [watch] = await db.select().from(priceWatchesTable)
    .where(and(eq(priceWatchesTable.id, id), eq(priceWatchesTable.userId, req.userId!))).limit(1);
  if (!watch) { res.status(404).json({ message: "Không tìm thấy" }); return; }
  if (watch.status !== "active") { res.status(400).json({ message: "Đã được kích hoạt hoặc hết hạn" }); return; }

  // Simulate hitting target — set current = target
  const [updated] = await db.update(priceWatchesTable).set({
    status: "triggered",
    currentPrice: watch.targetPrice,
    triggeredAt: new Date(),
    lastCheckedAt: new Date(),
  }).where(eq(priceWatchesTable.id, id)).returning();

  await db.insert(sellerNotificationsTable).values({
    sellerId: req.userId!,
    type: "price_hit",
    title: "🎯 Đã đến giá mục tiêu!",
    message: `"${watch.productTitle}" hiện đang ở mức ${Number(watch.targetPrice).toLocaleString("vi-VN")}đ — vào mua ngay!`,
  }).catch(() => {});

  res.json(updated);
});

// Demo: simulate periodic price refresh — randomized current price
router.post("/:id/refresh", requireAuth, requireSeller, async (req: AuthRequest, res: Response) => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(400).json({ message: "ID không hợp lệ" }); return; }
  const [watch] = await db.select().from(priceWatchesTable)
    .where(and(eq(priceWatchesTable.id, id), eq(priceWatchesTable.userId, req.userId!))).limit(1);
  if (!watch) { res.status(404).json({ message: "Không tìm thấy" }); return; }
  // Mock: bobble around current price
  const base = Number(watch.currentPrice ?? watch.targetPrice) * 1.15;
  const newPrice = Math.round(base * (0.9 + Math.random() * 0.2));
  const updates: Partial<typeof priceWatchesTable.$inferInsert> = {
    currentPrice: String(newPrice),
    lastCheckedAt: new Date(),
  };
  if (watch.status === "active" && newPrice <= Number(watch.targetPrice)) {
    updates.status = "triggered";
    updates.triggeredAt = new Date();
    await db.insert(sellerNotificationsTable).values({
      sellerId: req.userId!,
      type: "price_hit",
      title: "🎯 Đã đến giá mục tiêu!",
      message: `"${watch.productTitle}" về ${newPrice.toLocaleString("vi-VN")}đ — vào mua ngay!`,
    }).catch(() => {});
  }
  const [updated] = await db.update(priceWatchesTable).set(updates).where(eq(priceWatchesTable.id, id)).returning();
  res.json(updated);
});

export default router;
