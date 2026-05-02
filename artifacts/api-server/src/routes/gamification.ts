import { Router } from "express";
import { db, userGamificationTable, missionTemplatesTable, userDailyMissionsTable, spinResultsTable, affiliateLinksTable, usersTable } from "@workspace/db";
import { eq, and, desc, asc, sql, inArray } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router = Router();

// ── Level System ──────────────────────────────────────────────────
const LEVEL_THRESHOLDS = [0, 500, 2000, 5000, 10000, 25000];
const LEVEL_NAMES = ["Newbie", "Member", "Pro", "Elite", "Diamond", "Legend"];
const LEVEL_EMOJIS = ["🥉", "🥈", "🥇", "💎", "👑", "🌟"];

function calcLevel(xp: number) {
  let idx = 0;
  for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
    if (xp >= LEVEL_THRESHOLDS[i]) { idx = i; break; }
  }
  const cur = LEVEL_THRESHOLDS[idx];
  const next = LEVEL_THRESHOLDS[idx + 1] ?? cur + 50000;
  const isMax = idx === LEVEL_THRESHOLDS.length - 1;
  return {
    level: idx + 1,
    name: LEVEL_NAMES[idx],
    emoji: LEVEL_EMOJIS[idx],
    nextXp: isMax ? 0 : next - xp,
    progress: isMax ? 100 : Math.round((xp - cur) / (next - cur) * 100),
    currentThreshold: cur,
    nextThreshold: next,
  };
}

// ── Spin Rewards ──────────────────────────────────────────────────
const SPIN_REWARDS = [
  { segIdx: 0, type: "coins", value: 20,  label: "20 xu",   weight: 30, color: "#f97316" },
  { segIdx: 1, type: "coins", value: 50,  label: "50 xu",   weight: 22, color: "#fb923c" },
  { segIdx: 2, type: "xp",    value: 100, label: "100 XP",  weight: 20, color: "#fbbf24" },
  { segIdx: 3, type: "coins", value: 100, label: "100 xu",  weight: 13, color: "#22c55e" },
  { segIdx: 4, type: "xp",    value: 300, label: "300 XP",  weight: 8,  color: "#3b82f6" },
  { segIdx: 5, type: "coins", value: 500, label: "500 xu",  weight: 5,  color: "#8b5cf6" },
  { segIdx: 6, type: "spin",  value: 1,   label: "+1 Lượt", weight: 2,  color: "#ef4444" },
] as const;

function pickReward() {
  const total = SPIN_REWARDS.reduce((s, r) => s + r.weight, 0);
  let rand = Math.random() * total;
  for (const r of SPIN_REWARDS) {
    rand -= r.weight;
    if (rand <= 0) return r;
  }
  return SPIN_REWARDS[0];
}

// ── Default Mission Templates ─────────────────────────────────────
const DEFAULT_MISSIONS = [
  { title: "Tạo link hôm nay", description: "Tạo ít nhất 1 link hoàn tiền mới", type: "daily", category: "link", targetValue: 1, rewardXp: 50, rewardCoins: 30, sortOrder: 0 },
  { title: "Check-in hôm nay", description: "Đăng nhập và check-in điểm danh", type: "daily", category: "checkin", targetValue: 1, rewardXp: 30, rewardCoins: 20, sortOrder: 1 },
  { title: "Siêu link maker", description: "Tạo thêm 3 link hoàn tiền trong ngày", type: "daily", category: "link", targetValue: 3, rewardXp: 150, rewardCoins: 80, sortOrder: 2 },
  { title: "Cỗ máy link", description: "Tạo 5 link hoàn tiền trong hôm nay", type: "daily", category: "link", targetValue: 5, rewardXp: 300, rewardCoins: 150, sortOrder: 3 },
  { title: "Thử vận may", description: "Quay vòng quay may mắn 1 lần", type: "daily", category: "spin", targetValue: 1, rewardXp: 20, rewardCoins: 15, sortOrder: 4 },
];

// ── Helpers ───────────────────────────────────────────────────────
async function getOrCreateProfile(userId: number) {
  const rows = await db.select().from(userGamificationTable).where(eq(userGamificationTable.userId, userId)).limit(1);
  if (rows.length > 0) return rows[0];
  const [created] = await db.insert(userGamificationTable).values({ userId }).returning();
  return created;
}

async function ensureDefaultMissions() {
  const rows = await db.select({ id: missionTemplatesTable.id }).from(missionTemplatesTable).limit(1);
  if (rows.length === 0) {
    await db.insert(missionTemplatesTable).values(DEFAULT_MISSIONS);
  }
}

function adminOnly(req: AuthRequest, res: any): boolean {
  if (req.userRole !== "admin") { res.status(403).json({ message: "Không có quyền" }); return false; }
  return true;
}

// ── PUBLIC ────────────────────────────────────────────────────────

// GET /api/gamification/leaderboard
router.get("/leaderboard", async (_req, res) => {
  try {
    const rows = await db
      .select({
        xp: userGamificationTable.xp,
        level: userGamificationTable.level,
        streakDays: userGamificationTable.streakDays,
        name: usersTable.name,
        avatarUrl: usersTable.avatarUrl,
      })
      .from(userGamificationTable)
      .innerJoin(usersTable, eq(userGamificationTable.userId, usersTable.id))
      .orderBy(desc(userGamificationTable.xp))
      .limit(10);

    res.json(rows.map((r, i) => ({
      rank: i + 1,
      name: r.name,
      avatarUrl: r.avatarUrl,
      xp: r.xp,
      level: r.level,
      levelName: LEVEL_NAMES[Math.min(r.level - 1, LEVEL_NAMES.length - 1)],
      levelEmoji: LEVEL_EMOJIS[Math.min(r.level - 1, LEVEL_EMOJIS.length - 1)],
      streakDays: r.streakDays,
    })));
  } catch (err) {
    logger.error({ err }, "Failed to get leaderboard");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// GET /api/gamification/spin-rewards (public — for rendering the wheel)
router.get("/spin-rewards", (_req, res) => {
  res.json(SPIN_REWARDS.map(r => ({ label: r.label, color: r.color })));
});

// ── AUTH REQUIRED ─────────────────────────────────────────────────

// GET /api/gamification/status
router.get("/status", requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await getOrCreateProfile(req.id);
    const li = calcLevel(profile.xp);
    const today = new Date().toISOString().split("T")[0];
    res.json({
      xp: profile.xp,
      coins: profile.coins,
      level: li.level,
      levelName: li.name,
      levelEmoji: li.emoji,
      nextLevelXp: li.nextXp,
      progress: li.progress,
      currentThreshold: li.currentThreshold,
      nextThreshold: li.nextThreshold,
      streakDays: profile.streakDays,
      maxStreak: profile.maxStreak,
      lastCheckinDate: profile.lastCheckinDate,
      canCheckin: profile.lastCheckinDate !== today,
      spinTickets: profile.spinTickets,
      totalCheckins: profile.totalCheckins,
    });
  } catch (err) {
    logger.error({ err }, "Failed to get gamification status");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// POST /api/gamification/checkin
router.post("/checkin", requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.id;
    const today = new Date().toISOString().split("T")[0];
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().split("T")[0];

    const profile = await getOrCreateProfile(userId);
    if (profile.lastCheckinDate === today) {
      return res.status(400).json({ message: "Bạn đã check-in hôm nay rồi!" });
    }

    const isConsecutive = profile.lastCheckinDate === yesterday;
    const newStreak = isConsecutive ? profile.streakDays + 1 : 1;
    const maxStreak = Math.max(profile.maxStreak, newStreak);

    const xpEarned = 50;
    let coinsEarned = 10;
    if (newStreak >= 30) coinsEarned = 200;
    else if (newStreak >= 14) coinsEarned = 100;
    else if (newStreak >= 7) coinsEarned = 70;
    else if (newStreak >= 3) coinsEarned = 30;

    const newXp = profile.xp + xpEarned;
    const li = calcLevel(newXp);

    const [updated] = await db.update(userGamificationTable)
      .set({
        xp: newXp,
        coins: profile.coins + coinsEarned,
        streakDays: newStreak,
        maxStreak,
        lastCheckinDate: today,
        totalCheckins: profile.totalCheckins + 1,
        level: li.level,
        updatedAt: new Date(),
      })
      .where(eq(userGamificationTable.userId, userId))
      .returning();

    res.json({
      success: true,
      xpEarned,
      coinsEarned,
      streakDays: newStreak,
      maxStreak,
      isStreakMilestone: [3, 7, 14, 30].includes(newStreak),
      xp: updated.xp,
      coins: updated.coins,
      level: li.level,
      levelName: li.name,
    });
  } catch (err) {
    logger.error({ err }, "Failed to checkin");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// GET /api/gamification/missions
router.get("/missions", requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.id;
    const today = new Date().toISOString().split("T")[0];

    await ensureDefaultMissions();

    // Check if user has missions for today
    let userMissions = await db.select()
      .from(userDailyMissionsTable)
      .where(and(eq(userDailyMissionsTable.userId, userId), sql`${userDailyMissionsTable.date}::text = ${today}`));

    if (userMissions.length === 0) {
      const templates = await db.select().from(missionTemplatesTable)
        .where(and(eq(missionTemplatesTable.isActive, true), eq(missionTemplatesTable.type, "daily")))
        .orderBy(asc(missionTemplatesTable.sortOrder))
        .limit(3);

      if (templates.length > 0) {
        await db.insert(userDailyMissionsTable).values(
          templates.map(t => ({ userId, missionTemplateId: t.id, date: today }))
        );
        userMissions = await db.select()
          .from(userDailyMissionsTable)
          .where(and(eq(userDailyMissionsTable.userId, userId), sql`${userDailyMissionsTable.date}::text = ${today}`));
      }
    }

    // Load templates
    const templateIds = userMissions.map(m => m.missionTemplateId);
    if (templateIds.length === 0) return res.json([]);

    const templates = await db.select().from(missionTemplatesTable)
      .where(inArray(missionTemplatesTable.id, templateIds));
    const tplMap = new Map(templates.map(t => [t.id, t]));

    // Get link count for today (for "link" missions)
    const [linkRow] = await db.select({ count: sql<number>`count(*)::int` })
      .from(affiliateLinksTable)
      .where(and(eq(affiliateLinksTable.userId, userId), sql`DATE(${affiliateLinksTable.createdAt}) = CURRENT_DATE`));
    const linkCount = Number(linkRow?.count ?? 0);

    // Get checkin status
    const profile = await getOrCreateProfile(userId);
    const checkinDone = profile.lastCheckinDate === today ? 1 : 0;

    const result = await Promise.all(userMissions.map(async um => {
      const t = tplMap.get(um.missionTemplateId);
      if (!t) return null;

      let progress = um.progress;
      if (!um.isClaimed) {
        if (t.category === "link") progress = Math.min(linkCount, t.targetValue);
        else if (t.category === "checkin") progress = checkinDone;

        const isCompleted = progress >= t.targetValue;
        if (progress !== um.progress || isCompleted !== um.isCompleted) {
          await db.update(userDailyMissionsTable)
            .set({ progress, isCompleted })
            .where(eq(userDailyMissionsTable.id, um.id));
        }
      }

      return {
        id: um.id,
        title: t.title,
        description: t.description,
        category: t.category,
        progress,
        targetValue: t.targetValue,
        isCompleted: progress >= t.targetValue,
        isClaimed: um.isClaimed,
        rewardXp: t.rewardXp,
        rewardCoins: t.rewardCoins,
        ctaUrl: t.ctaUrl ?? null,
        ctaLabel: t.ctaLabel ?? null,
        instructions: t.instructions ?? null,
        iconEmoji: t.iconEmoji ?? null,
      };
    }));

    res.json(result.filter(Boolean));
  } catch (err) {
    logger.error({ err }, "Failed to get missions");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// POST /api/gamification/missions/:id/claim
router.post("/missions/:id/claim", requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.id;
    const missionId = parseInt(req.params.id, 10);

    const [mission] = await db.select().from(userDailyMissionsTable)
      .where(and(eq(userDailyMissionsTable.id, missionId), eq(userDailyMissionsTable.userId, userId)));

    if (!mission) return res.status(404).json({ message: "Không tìm thấy nhiệm vụ" });
    if (mission.isClaimed) return res.status(400).json({ message: "Đã nhận thưởng rồi!" });
    if (!mission.isCompleted) return res.status(400).json({ message: "Chưa hoàn thành nhiệm vụ!" });

    const [tpl] = await db.select().from(missionTemplatesTable).where(eq(missionTemplatesTable.id, mission.missionTemplateId));
    if (!tpl) return res.status(404).json({ message: "Template không tồn tại" });

    await db.update(userDailyMissionsTable).set({ isClaimed: true }).where(eq(userDailyMissionsTable.id, missionId));

    const profile = await getOrCreateProfile(userId);
    const newXp = profile.xp + tpl.rewardXp;
    const li = calcLevel(newXp);
    await db.update(userGamificationTable)
      .set({ xp: newXp, coins: profile.coins + tpl.rewardCoins, level: li.level, updatedAt: new Date() })
      .where(eq(userGamificationTable.userId, userId));

    res.json({ success: true, xpEarned: tpl.rewardXp, coinsEarned: tpl.rewardCoins, level: li.level, levelName: li.name });
  } catch (err) {
    logger.error({ err }, "Failed to claim mission");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// POST /api/gamification/spin
router.post("/spin", requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.id;
    const today = new Date().toISOString().split("T")[0];

    const profile = await getOrCreateProfile(userId);
    if (profile.spinTickets <= 0) {
      return res.status(400).json({ message: "Hết lượt quay! Hoàn thành nhiệm vụ hoặc check-in để nhận thêm." });
    }

    const reward = pickReward();
    let newXp = profile.xp;
    let newCoins = profile.coins;
    let newTickets = profile.spinTickets - 1;

    if (reward.type === "xp") newXp += reward.value;
    else if (reward.type === "coins") newCoins += reward.value;
    else if (reward.type === "spin") newTickets += reward.value; // net 0

    const li = calcLevel(newXp);
    await db.update(userGamificationTable)
      .set({ xp: newXp, coins: newCoins, spinTickets: newTickets, level: li.level, updatedAt: new Date() })
      .where(eq(userGamificationTable.userId, userId));

    await db.insert(spinResultsTable).values({
      userId,
      rewardType: reward.type,
      rewardValue: reward.value,
      rewardLabel: reward.label,
      spinDate: today,
    });

    // Update spin missions
    const todayMissions = await db.select()
      .from(userDailyMissionsTable)
      .where(and(eq(userDailyMissionsTable.userId, userId), sql`${userDailyMissionsTable.date}::text = ${today}`));

    for (const m of todayMissions) {
      const [t] = await db.select().from(missionTemplatesTable).where(eq(missionTemplatesTable.id, m.missionTemplateId));
      if (t?.category === "spin" && !m.isClaimed) {
        await db.update(userDailyMissionsTable)
          .set({ progress: 1, isCompleted: true })
          .where(eq(userDailyMissionsTable.id, m.id));
      }
    }

    res.json({
      success: true,
      segmentIndex: reward.segIdx,
      rewardType: reward.type,
      rewardValue: reward.value,
      rewardLabel: reward.label,
      rewardColor: reward.color,
      xp: newXp,
      coins: newCoins,
      spinTickets: newTickets,
      level: li.level,
      levelName: li.name,
    });
  } catch (err) {
    logger.error({ err }, "Failed to spin");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// ── ADMIN ─────────────────────────────────────────────────────────

router.get("/admin/missions", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  try {
    await ensureDefaultMissions();
    const missions = await db.select().from(missionTemplatesTable).orderBy(asc(missionTemplatesTable.sortOrder), asc(missionTemplatesTable.id));
    res.json(missions);
  } catch (err) {
    logger.error({ err }, "Failed to list admin missions");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// Allowed mission categories (server-side validation)
const ALLOWED_CATEGORIES = new Set(["link", "checkin", "spin", "cashback", "share", "promo", "custom"]);
const ALLOWED_TYPES = new Set(["daily", "weekly"]);

function sanitizeMissionPayload(body: any): { ok: true; data: any } | { ok: false; message: string } {
  const title = String(body?.title ?? "").trim();
  const description = String(body?.description ?? "").trim();
  if (title.length === 0 || title.length > 200) return { ok: false, message: "Tên nhiệm vụ phải có 1-200 ký tự" };
  if (description.length === 0 || description.length > 500) return { ok: false, message: "Mô tả ngắn phải có 1-500 ký tự" };

  const type = String(body?.type ?? "daily");
  if (!ALLOWED_TYPES.has(type)) return { ok: false, message: "Loại nhiệm vụ không hợp lệ" };
  const category = String(body?.category ?? "");
  if (!ALLOWED_CATEGORIES.has(category)) return { ok: false, message: "Danh mục không hợp lệ" };

  const num = (v: any, def: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : def;
  };
  const targetValue = Math.max(1, Math.floor(num(body?.targetValue, 1)));
  const rewardXp = Math.max(0, Math.floor(num(body?.rewardXp, 0)));
  const rewardCoins = Math.max(0, Math.floor(num(body?.rewardCoins, 0)));
  const sortOrder = Math.floor(num(body?.sortOrder, 0));

  // Optional fields
  const ctaUrlRaw = body?.ctaUrl == null ? "" : String(body.ctaUrl).trim();
  let ctaUrl: string | null = null;
  if (ctaUrlRaw.length > 0) {
    if (ctaUrlRaw.length > 2000) return { ok: false, message: "Link CTA quá dài" };
    try {
      const u = new URL(ctaUrlRaw);
      if (!["http:", "https:"].includes(u.protocol)) return { ok: false, message: "Link CTA phải là http(s)" };
      ctaUrl = u.toString();
    } catch {
      return { ok: false, message: "Link CTA không hợp lệ" };
    }
  }
  const ctaLabelRaw = body?.ctaLabel == null ? "" : String(body.ctaLabel).trim();
  if (ctaLabelRaw.length > 60) return { ok: false, message: "Nhãn nút CTA tối đa 60 ký tự" };
  const ctaLabel = ctaLabelRaw.length > 0 ? ctaLabelRaw : null;

  const instructionsRaw = body?.instructions == null ? "" : String(body.instructions);
  if (instructionsRaw.length > 5000) return { ok: false, message: "Hướng dẫn tối đa 5000 ký tự" };
  const instructions = instructionsRaw.trim().length > 0 ? instructionsRaw : null;

  const iconEmojiRaw = body?.iconEmoji == null ? "" : String(body.iconEmoji).trim();
  if (iconEmojiRaw.length > 8) return { ok: false, message: "Emoji icon tối đa 8 ký tự" };
  const iconEmoji = iconEmojiRaw.length > 0 ? iconEmojiRaw : null;

  return {
    ok: true,
    data: {
      title, description, type, category, targetValue, rewardXp, rewardCoins,
      isActive: body?.isActive !== false,
      sortOrder, ctaUrl, ctaLabel, instructions, iconEmoji,
    },
  };
}

router.post("/admin/missions", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  const v = sanitizeMissionPayload(req.body);
  if (!v.ok) return res.status(400).json({ message: v.message });
  try {
    const [created] = await db.insert(missionTemplatesTable).values(v.data).returning();
    res.status(201).json(created);
  } catch (err) {
    logger.error({ err }, "Failed to create admin mission");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

router.put("/admin/missions/:id", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) return res.status(400).json({ message: "ID không hợp lệ" });
  const v = sanitizeMissionPayload(req.body);
  if (!v.ok) return res.status(400).json({ message: v.message });
  try {
    const [updated] = await db.update(missionTemplatesTable).set(v.data).where(eq(missionTemplatesTable.id, id)).returning();
    if (!updated) return res.status(404).json({ message: "Không tìm thấy" });
    res.json(updated);
  } catch (err) {
    logger.error({ err }, "Failed to update admin mission");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

router.delete("/admin/missions/:id", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  const id = parseInt(req.params.id, 10);
  try {
    await db.delete(missionTemplatesTable).where(eq(missionTemplatesTable.id, id));
    res.status(204).send();
  } catch (err) {
    logger.error({ err }, "Failed to delete admin mission");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

export default router;
