// User 2FA (TOTP) — any authenticated user can enable TOTP to protect
// sensitive actions (withdraw, high-value reward redemption).
// X-User-2FA-Token header carries the 10-min session token.
import { Router, type Response, type NextFunction } from "express";
import { authenticator } from "otplib";
import QRCode from "qrcode";
import { randomBytes } from "crypto";
import { pool, db, usersTable, user2faSessionsTable } from "@workspace/db";
import { eq, lt } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router = Router();
const TWO_FA_SESSION_TTL_MIN = 10;
const ISSUER = "ShopeeCash MMO";

authenticator.options = { window: 1, step: 30 };

router.use(requireAuth);

// ── Helpers ────────────────────────────────────────────────────────
async function getValid2faSession(req: AuthRequest): Promise<boolean> {
  const tok = req.headers["x-user-2fa-token"];
  if (!tok || typeof tok !== "string") return false;
  const [s] = await db.select()
    .from(user2faSessionsTable)
    .where(eq(user2faSessionsTable.sessionToken, tok))
    .limit(1);
  if (!s) return false;
  if (s.userId !== req.userId!) return false;
  if (new Date(s.expiresAt) < new Date()) {
    await db.delete(user2faSessionsTable).where(eq(user2faSessionsTable.id, s.id));
    return false;
  }
  return true;
}

async function createSession(userId: number): Promise<{ token: string; expiresInMinutes: number }> {
  // Cleanup expired sessions
  await db.delete(user2faSessionsTable).where(lt(user2faSessionsTable.expiresAt, new Date()));
  const token = "u2fa_" + randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + TWO_FA_SESSION_TTL_MIN * 60 * 1000);
  await db.insert(user2faSessionsTable).values({ userId, sessionToken: token, expiresAt });
  return { token, expiresInMinutes: TWO_FA_SESSION_TTL_MIN };
}

// ── Exported middleware for route protection ───────────────────────
// Pass-through if user has 2FA disabled; 401+TWO_FA_REQUIRED if enabled but no valid session.
export async function requireUser2fa(req: AuthRequest, res: Response, next: NextFunction) {
  const [u] = await db.select({ twoFaEnabled: usersTable.twoFaEnabled })
    .from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
  if (!u?.twoFaEnabled) { next(); return; }
  const ok = await getValid2faSession(req);
  if (!ok) {
    res.status(401).json({ message: "Cần xác thực 2FA gần đây để thực hiện thao tác này", code: "USER_TWO_FA_REQUIRED" });
    return;
  }
  next();
}

// ── GET /api/user/security/2fa/status ─────────────────────────────
router.get("/2fa/status", async (req: AuthRequest, res) => {
  const [u] = await db.select({
    twoFaEnabled: usersTable.twoFaEnabled,
    twoFaEnabledAt: usersTable.twoFaEnabledAt,
  }).from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
  if (!u) { res.status(404).json({ message: "Không tìm thấy" }); return; }
  res.json({
    twoFaEnabled: u.twoFaEnabled,
    twoFaEnabledAt: u.twoFaEnabledAt,
    twoFaRecentlyVerified: await getValid2faSession(req),
  });
});

// ── POST /api/user/security/2fa/setup ────────────────────────────
router.post("/2fa/setup", async (req: AuthRequest, res) => {
  const [u] = await db.select({ email: usersTable.email, twoFaEnabled: usersTable.twoFaEnabled })
    .from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
  if (!u) { res.status(404).json({ message: "Không tìm thấy" }); return; }
  if (u.twoFaEnabled) { res.status(400).json({ message: "2FA đã được kích hoạt — vô hiệu hoá trước khi cài đặt lại" }); return; }
  const secret = authenticator.generateSecret();
  const uri = authenticator.keyuri(u.email, ISSUER, secret);
  const qrDataUrl = await QRCode.toDataURL(uri);
  await db.update(usersTable).set({ twoFaSecret: secret }).where(eq(usersTable.id, req.userId!));
  res.json({ secret, qrDataUrl });
});

// ── POST /api/user/security/2fa/enable ───────────────────────────
router.post("/2fa/enable", async (req: AuthRequest, res) => {
  const code = String(req.body?.code ?? "").trim();
  const [u] = await db.select({ twoFaEnabled: usersTable.twoFaEnabled, twoFaSecret: usersTable.twoFaSecret })
    .from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
  if (!u) { res.status(404).json({ message: "Không tìm thấy" }); return; }
  if (u.twoFaEnabled) { res.status(400).json({ message: "2FA đã được kích hoạt" }); return; }
  if (!u.twoFaSecret) { res.status(400).json({ message: "Hãy khởi tạo 2FA trước (POST /setup)" }); return; }
  if (!authenticator.check(code, u.twoFaSecret)) { res.status(400).json({ message: "Mã 2FA không đúng" }); return; }
  await db.update(usersTable)
    .set({ twoFaEnabled: true, twoFaEnabledAt: new Date() })
    .where(eq(usersTable.id, req.userId!));
  const session = await createSession(req.userId!);
  logger.info({ userId: req.userId }, "user 2FA enabled");
  res.json({ success: true, twoFaSessionToken: session.token, expiresInMinutes: session.expiresInMinutes });
});

// ── POST /api/user/security/2fa/verify ───────────────────────────
router.post("/2fa/verify", async (req: AuthRequest, res) => {
  const code = String(req.body?.code ?? "").trim();
  const [u] = await db.select({ twoFaEnabled: usersTable.twoFaEnabled, twoFaSecret: usersTable.twoFaSecret })
    .from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
  if (!u?.twoFaEnabled || !u.twoFaSecret) { res.status(400).json({ message: "2FA chưa được bật" }); return; }
  if (!authenticator.check(code, u.twoFaSecret)) { res.status(400).json({ message: "Mã 2FA không đúng" }); return; }
  const session = await createSession(req.userId!);
  res.json({ success: true, twoFaSessionToken: session.token, expiresInMinutes: session.expiresInMinutes });
});

// ── POST /api/user/security/2fa/disable ──────────────────────────
router.post("/2fa/disable", async (req: AuthRequest, res) => {
  const code = String(req.body?.code ?? "").trim();
  const [u] = await db.select({ twoFaEnabled: usersTable.twoFaEnabled, twoFaSecret: usersTable.twoFaSecret })
    .from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
  if (!u?.twoFaEnabled || !u.twoFaSecret) { res.status(400).json({ message: "2FA chưa được bật" }); return; }
  if (!authenticator.check(code, u.twoFaSecret)) { res.status(400).json({ message: "Mã 2FA không đúng" }); return; }
  await db.update(usersTable)
    .set({ twoFaEnabled: false, twoFaSecret: null, twoFaEnabledAt: null })
    .where(eq(usersTable.id, req.userId!));
  await db.delete(user2faSessionsTable).where(eq(user2faSessionsTable.userId, req.userId!));
  logger.info({ userId: req.userId }, "user 2FA disabled");
  res.json({ success: true });
});

export default router;
