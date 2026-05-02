import { Router } from "express";
import { db } from "@workspace/db";
import { fakeNotificationsTable, fakeNotificationSettingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router = Router();

// ── Helpers ──────────────────────────────────────────────────────
const LAST_NAMES = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Phan", "Vũ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Lý"];
const MIDDLE_CHARS = ["V", "T", "M", "Q", "H", "A", "D", "N", "K", "S", "X"];
const FIRST_CHARS = ["A", "B", "C", "D", "H", "L", "M", "N", "P", "Q", "S", "T", "U", "V", "X", "Y"];
const PLATFORMS_VI = ["Shopee", "Lazada", "TikTok Shop"];

const DEFAULT_TEMPLATES = [
  { type: "cashback_received", template: "{name} vừa nhận {amount} hoàn tiền từ {platform}", platform: null, amountMin: 8000, amountMax: 120000, sortOrder: 0 },
  { type: "cashback_received", template: "{name} vừa nhận được {amount} cashback từ {platform}", platform: null, amountMin: 15000, amountMax: 150000, sortOrder: 1 },
  { type: "cashback_received", template: "{name} vừa được cộng {amount} tiền hoàn vào ví", platform: null, amountMin: 5000, amountMax: 80000, sortOrder: 2 },
  { type: "link_created", template: "{name} vừa tạo link hoàn tiền thành công trên {platform}", platform: null, amountMin: 0, amountMax: 0, sortOrder: 3 },
  { type: "link_created", template: "{name} vừa tạo link {platform} và đang chờ hoàn tiền", platform: null, amountMin: 0, amountMax: 0, sortOrder: 4 },
  { type: "withdrawal", template: "{name} vừa rút {amount} về MoMo thành công", platform: null, amountMin: 50000, amountMax: 500000, sortOrder: 5 },
  { type: "withdrawal", template: "{name} vừa chuyển {amount} về ngân hàng", platform: null, amountMin: 100000, amountMax: 800000, sortOrder: 6 },
  { type: "new_user", template: "{name} vừa đăng ký và nhận ưu đãi hoàn tiền đầu tiên", platform: null, amountMin: 0, amountMax: 0, sortOrder: 7 },
];

const DEFAULT_SETTINGS = {
  isEnabled: true,
  minDelaySec: 8,
  maxDelaySec: 30,
  maxPerSession: 15,
  activeHourStart: 7,
  activeHourEnd: 23,
};

function randomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min: number, max: number): number {
  if (min >= max) return min;
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomName(): string {
  return `${randomItem(LAST_NAMES)} ${randomItem(MIDDLE_CHARS)}.${randomItem(FIRST_CHARS)}.`;
}

function formatVND(n: number): string {
  return n.toLocaleString("vi-VN") + "đ";
}

function fillTemplate(template: string, platform: string | null | undefined, amountMin: number, amountMax: number): string {
  const name = randomName();
  const rawAmount = randomInt(amountMin, amountMax);
  const amount = Math.round(rawAmount / 1000) * 1000;
  const plt = platform ?? randomItem(PLATFORMS_VI);
  return template
    .replace(/{name}/g, name)
    .replace(/{amount}/g, formatVND(amount))
    .replace(/{platform}/g, plt);
}

async function getOrCreateSettings() {
  const rows = await db.select().from(fakeNotificationSettingsTable).limit(1);
  if (rows.length > 0) return rows[0];
  const [created] = await db.insert(fakeNotificationSettingsTable).values(DEFAULT_SETTINGS).returning();
  return created;
}

async function ensureDefaultTemplates() {
  const rows = await db.select({ id: fakeNotificationsTable.id }).from(fakeNotificationsTable).limit(1);
  if (rows.length === 0) {
    await db.insert(fakeNotificationsTable).values(DEFAULT_TEMPLATES);
  }
}

// ── PUBLIC ROUTES ─────────────────────────────────────────────────

// GET /api/activity/settings
router.get("/settings", async (_req, res) => {
  try {
    const s = await getOrCreateSettings();
    res.json({
      isEnabled: s.isEnabled,
      minDelaySec: s.minDelaySec,
      maxDelaySec: s.maxDelaySec,
      maxPerSession: s.maxPerSession,
      activeHourStart: s.activeHourStart,
      activeHourEnd: s.activeHourEnd,
    });
  } catch (err) {
    logger.error({ err }, "Failed to get activity settings");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// GET /api/activity/next — returns a random filled notification
router.get("/next", async (_req, res) => {
  try {
    const s = await getOrCreateSettings();

    if (!s.isEnabled) return res.status(204).send();

    // Active hours check (Vietnam = UTC+7)
    const vnHour = (new Date().getUTCHours() + 7) % 24;
    if (vnHour < s.activeHourStart || vnHour >= s.activeHourEnd) return res.status(204).send();

    await ensureDefaultTemplates();
    const templates = await db
      .select()
      .from(fakeNotificationsTable)
      .where(eq(fakeNotificationsTable.isActive, true));

    if (templates.length === 0) return res.status(204).send();

    const tmpl = templates[Math.floor(Math.random() * templates.length)];
    const message = fillTemplate(tmpl.template, tmpl.platform, tmpl.amountMin, tmpl.amountMax);

    const emojiMap: Record<string, string> = {
      cashback_received: "💰",
      link_created: "🔗",
      withdrawal: "🏦",
      new_user: "🎉",
    };
    const typeMap: Record<string, "cashback" | "link" | "withdraw"> = {
      cashback_received: "cashback",
      link_created: "link",
      withdrawal: "withdraw",
      new_user: "cashback",
    };

    res.json({
      id: tmpl.id,
      type: typeMap[tmpl.type] ?? "cashback",
      message,
      emoji: emojiMap[tmpl.type] ?? "💰",
    });
  } catch (err) {
    logger.error({ err }, "Failed to get next activity");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// ── ADMIN ROUTES ──────────────────────────────────────────────────

function adminOnly(req: AuthRequest, res: any): boolean {
  if (req.user?.role !== "admin") {
    res.status(403).json({ message: "Không có quyền" });
    return false;
  }
  return true;
}

// GET /api/activity/admin/templates
router.get("/admin/templates", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  try {
    await ensureDefaultTemplates();
    const templates = await db
      .select()
      .from(fakeNotificationsTable)
      .orderBy(fakeNotificationsTable.sortOrder, fakeNotificationsTable.id);
    res.json(templates);
  } catch (err) {
    logger.error({ err }, "Failed to list templates");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// POST /api/activity/admin/templates
router.post("/admin/templates", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  try {
    const { type, template, platform, amountMin, amountMax, isActive, sortOrder } = req.body as Record<string, any>;
    const [created] = await db
      .insert(fakeNotificationsTable)
      .values({
        type: type ?? "cashback_received",
        template,
        platform: platform || null,
        amountMin: Number(amountMin ?? 5000),
        amountMax: Number(amountMax ?? 150000),
        isActive: isActive ?? true,
        sortOrder: Number(sortOrder ?? 0),
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    logger.error({ err }, "Failed to create template");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// PUT /api/activity/admin/templates/:id
router.put("/admin/templates/:id", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  const id = parseInt(req.params.id, 10);
  try {
    const { type, template, platform, amountMin, amountMax, isActive, sortOrder } = req.body as Record<string, any>;
    const [updated] = await db
      .update(fakeNotificationsTable)
      .set({
        type,
        template,
        platform: platform || null,
        amountMin: Number(amountMin),
        amountMax: Number(amountMax),
        isActive,
        sortOrder: Number(sortOrder ?? 0),
      })
      .where(eq(fakeNotificationsTable.id, id))
      .returning();
    if (!updated) return res.status(404).json({ message: "Không tìm thấy" });
    res.json(updated);
  } catch (err) {
    logger.error({ err }, "Failed to update template");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// DELETE /api/activity/admin/templates/:id
router.delete("/admin/templates/:id", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  const id = parseInt(req.params.id, 10);
  try {
    await db.delete(fakeNotificationsTable).where(eq(fakeNotificationsTable.id, id));
    res.status(204).send();
  } catch (err) {
    logger.error({ err }, "Failed to delete template");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// GET /api/activity/admin/settings
router.get("/admin/settings", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  try {
    const settings = await getOrCreateSettings();
    res.json(settings);
  } catch (err) {
    logger.error({ err }, "Failed to get admin settings");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

// PUT /api/activity/admin/settings
router.put("/admin/settings", requireAuth, async (req: AuthRequest, res) => {
  if (!adminOnly(req, res)) return;
  try {
    const { isEnabled, minDelaySec, maxDelaySec, maxPerSession, activeHourStart, activeHourEnd } = req.body as Record<string, any>;
    const existing = await getOrCreateSettings();
    const [updated] = await db
      .update(fakeNotificationSettingsTable)
      .set({
        isEnabled,
        minDelaySec: Number(minDelaySec),
        maxDelaySec: Number(maxDelaySec),
        maxPerSession: Number(maxPerSession),
        activeHourStart: Number(activeHourStart),
        activeHourEnd: Number(activeHourEnd),
        updatedAt: new Date(),
      })
      .where(eq(fakeNotificationSettingsTable.id, existing.id))
      .returning();
    res.json(updated);
  } catch (err) {
    logger.error({ err }, "Failed to update settings");
    res.status(500).json({ message: "Lỗi máy chủ" });
  }
});

export default router;
