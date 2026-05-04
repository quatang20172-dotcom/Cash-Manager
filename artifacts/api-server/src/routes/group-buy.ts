import { Router } from "express";
import { db, groupBuysTable, groupBuyMembersTable, usersTable, sellerNotificationsTable } from "@workspace/db";
import { and, desc, eq, sql, gt } from "drizzle-orm";
import { z } from "zod";
import { requireAuth, optionalAuth, AuthRequest } from "../middlewares/auth";
import { Request, Response } from "express";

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
      if (domains.some(d => host === d || host.endsWith("." + d))) return p as "shopee" | "lazada" | "tiktok";
    }
    return null;
  } catch { return null; }
}

function makeShareCode() {
  return Math.random().toString(36).slice(2, 10).toUpperCase();
}

const CreateBody = z.object({
  productUrl: z.string().url(),
  productTitle: z.string().min(2).max(200),
  productImageUrl: z.string().url().optional().nullable(),
  targetMembers: z.number().int().min(2).max(50).optional(),
  bonusMultiplier: z.number().min(1).max(5).optional(),
  durationHours: z.number().int().min(1).max(168).optional(), // up to 7 days
});

// List all open group buys (public-ish: any authed user)
router.get("/", requireAuth, async (req: AuthRequest, res: Response) => {
  const now = new Date();
  // Auto-expire stale rows
  await db.update(groupBuysTable).set({ status: "expired" })
    .where(and(eq(groupBuysTable.status, "open"), sql`expires_at < ${now}`)).catch(() => {});

  const rows = await db.select({
    id: groupBuysTable.id,
    productUrl: groupBuysTable.productUrl,
    productTitle: groupBuysTable.productTitle,
    productImageUrl: groupBuysTable.productImageUrl,
    platform: groupBuysTable.platform,
    targetMembers: groupBuysTable.targetMembers,
    currentMembers: groupBuysTable.currentMembers,
    bonusMultiplier: groupBuysTable.bonusMultiplier,
    shareCode: groupBuysTable.shareCode,
    status: groupBuysTable.status,
    expiresAt: groupBuysTable.expiresAt,
    createdAt: groupBuysTable.createdAt,
    organizerId: groupBuysTable.organizerId,
    organizerName: usersTable.name,
  }).from(groupBuysTable)
    .leftJoin(usersTable, eq(usersTable.id, groupBuysTable.organizerId))
    .where(sql`${groupBuysTable.status} IN ('open', 'fulfilled')`)
    .orderBy(desc(groupBuysTable.createdAt))
    .limit(50);

  // Mark which the current user has joined
  const myMemberships = await db.select({ groupBuyId: groupBuyMembersTable.groupBuyId })
    .from(groupBuyMembersTable).where(eq(groupBuyMembersTable.userId, req.userId!));
  const joinedSet = new Set(myMemberships.map(m => m.groupBuyId));

  res.json(rows.map(r => ({ ...r, joined: joinedSet.has(r.id), isMine: r.organizerId === req.userId })));
});

router.post("/", requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = CreateBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ message: "Dữ liệu không hợp lệ", errors: parsed.error.issues }); return; }
  const { productUrl, productTitle, productImageUrl, targetMembers, bonusMultiplier, durationHours } = parsed.data;
  const platform = detectPlatform(productUrl);
  if (!platform) { res.status(400).json({ message: "URL không thuộc sàn nào được hỗ trợ" }); return; }

  // Generate unique short code
  let shareCode = makeShareCode();
  for (let i = 0; i < 5; i++) {
    const ex = await db.select({ id: groupBuysTable.id }).from(groupBuysTable)
      .where(eq(groupBuysTable.shareCode, shareCode)).limit(1);
    if (ex.length === 0) break;
    shareCode = makeShareCode();
  }

  const expiresAt = new Date(Date.now() + (durationHours || 24) * 3600 * 1000);

  const [created] = await db.insert(groupBuysTable).values({
    organizerId: req.userId!,
    productUrl,
    productTitle,
    productImageUrl: productImageUrl || null,
    platform,
    targetMembers: targetMembers || 5,
    bonusMultiplier: String(bonusMultiplier || 1.5),
    shareCode,
    expiresAt,
  }).returning();

  // Organizer auto-joins
  await db.insert(groupBuyMembersTable).values({ groupBuyId: created.id, userId: req.userId! }).catch(() => {});

  res.status(201).json({ ...created, joined: true, isMine: true });
});

// Join a group buy — atomic
router.post("/:id/join", requireAuth, async (req: AuthRequest, res: Response) => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(400).json({ message: "ID không hợp lệ" }); return; }

  // Check existence + capacity prior (for clearer error messages); the actual reservation is atomic below
  const [g0] = await db.select().from(groupBuysTable).where(eq(groupBuysTable.id, id)).limit(1);
  if (!g0) { res.status(404).json({ message: "Không tìm thấy nhóm" }); return; }
  if (g0.status !== "open") { res.status(400).json({ message: "Nhóm này đã đóng" }); return; }
  if (g0.expiresAt < new Date()) { res.status(400).json({ message: "Nhóm đã hết hạn" }); return; }

  // Insert membership first; unique index prevents double-join
  try {
    await db.insert(groupBuyMembersTable).values({ groupBuyId: id, userId: req.userId! });
  } catch {
    res.status(400).json({ message: "Bạn đã tham gia nhóm này rồi" });
    return;
  }

  // Atomic capacity check + increment in a single SQL statement
  const reserved = await db.update(groupBuysTable).set({
    currentMembers: sql`current_members + 1`,
    status: sql`CASE WHEN current_members + 1 >= target_members THEN 'fulfilled'::group_buy_status ELSE status END`,
  }).where(and(
    eq(groupBuysTable.id, id),
    eq(groupBuysTable.status, "open"),
    sql`current_members < target_members`,
    sql`expires_at > NOW()`,
  )).returning();

  if (reserved.length === 0) {
    // Roll back the membership row
    await db.delete(groupBuyMembersTable)
      .where(and(eq(groupBuyMembersTable.groupBuyId, id), eq(groupBuyMembersTable.userId, req.userId!)));
    res.status(400).json({ message: "Nhóm đã đủ hoặc đã đóng" });
    return;
  }

  const updated = reserved[0];
  if (updated.status === "fulfilled") {
    await db.insert(sellerNotificationsTable).values({
      sellerId: g0.organizerId,
      type: "group_buy_full",
      title: "🎉 Nhóm Mua Chung đã đủ người!",
      message: `Nhóm "${g0.productTitle}" đã đủ ${g0.targetMembers} thành viên — bonus cashback x${Number(g0.bonusMultiplier)} đã kích hoạt!`,
    }).catch(() => {});
  }

  res.json(updated);
});

// Get one group buy with members
router.get("/:idOrCode", requireAuth, async (req: AuthRequest, res: Response) => {
  const idOrCode = String(req.params.idOrCode);
  const id = parseInt(idOrCode);
  const [g] = await db.select().from(groupBuysTable)
    .where(isNaN(id) ? eq(groupBuysTable.shareCode, idOrCode.toUpperCase()) : eq(groupBuysTable.id, id))
    .limit(1);
  if (!g) { res.status(404).json({ message: "Không tìm thấy" }); return; }
  const members = await db.select({
    id: groupBuyMembersTable.id,
    userId: groupBuyMembersTable.userId,
    name: usersTable.name,
    joinedAt: groupBuyMembersTable.joinedAt,
  }).from(groupBuyMembersTable)
    .leftJoin(usersTable, eq(usersTable.id, groupBuyMembersTable.userId))
    .where(eq(groupBuyMembersTable.groupBuyId, g.id));
  const isOrganizer = g.organizerId === req.userId;
  const safeMembers = members.map(m => ({
    id: m.id,
    name: m.name,
    joinedAt: m.joinedAt,
    isMe: m.userId === req.userId,
  }));
  res.json({ ...g, members: safeMembers, memberCount: members.length, joined: members.some(m => m.userId === req.userId), isMine: isOrganizer });
});

// Leave a group buy
router.delete("/:id/leave", requireAuth, async (req: AuthRequest, res: Response) => {
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) { res.status(400).json({ message: "ID không hợp lệ" }); return; }
  const [g] = await db.select().from(groupBuysTable).where(eq(groupBuysTable.id, id)).limit(1);
  if (!g) { res.status(404).json({ message: "Không tìm thấy" }); return; }
  if (g.organizerId === req.userId) { res.status(400).json({ message: "Người tạo nhóm không thể rời nhóm" }); return; }

  const removed = await db.delete(groupBuyMembersTable)
    .where(and(eq(groupBuyMembersTable.groupBuyId, id), eq(groupBuyMembersTable.userId, req.userId!)))
    .returning({ id: groupBuyMembersTable.id });
  if (removed.length === 0) { res.status(400).json({ message: "Bạn chưa tham gia nhóm này" }); return; }

  // Atomic decrement; only downgrade fulfilled→open if we now drop below target
  await db.update(groupBuysTable).set({
    currentMembers: sql`current_members - 1`,
    status: sql`CASE WHEN status = 'fulfilled' AND (current_members - 1) < target_members THEN 'open'::group_buy_status ELSE status END`,
  }).where(eq(groupBuysTable.id, id));

  res.json({ message: "Đã rời nhóm" });
});

export default router;
