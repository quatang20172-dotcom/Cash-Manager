// Admin 2FA (TOTP) — setup, enable, disable, verify
// Sensitive admin actions (withdrawal approve/reject, auto-payout config) call require2faRecent
// which requires a recent (10 min) 2FA verification IF the admin has 2FA enabled.
import { Router, type Request, type Response, type NextFunction } from "express";
import { authenticator } from "otplib";
import QRCode from "qrcode";
import { randomBytes } from "crypto";
import { pool, db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router = Router();

const TWO_FA_SESSION_TTL_MIN = 10;
const ISSUER = "ShopeeCash MMO";

// 30s window with ±1 step tolerance (handles clock drift)
authenticator.options = { window: 1, step: 30 };

function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (req.userRole !== "admin") {
    res.status(403).json({ message: "Chỉ admin mới có quyền" });
    return;
  }
  next();
}

router.use(requireAuth, requireAdmin);

// ── GET /api/admin/security/status ─────────────────────────────────
router.get("/status", async (req: AuthRequest, res) => {
  const [u] = await db.select({
    twoFaEnabled: usersTable.twoFaEnabled,
    twoFaEnabledAt: usersTable.twoFaEnabledAt,
  }).from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
  if (!u) return res.status(404).json({ message: "Không tìm thấy" });
  res.json({
    twoFaEnabled: u.twoFaEnabled,
    twoFaEnabledAt: u.twoFaEnabledAt,
    twoFaRecentlyVerified: !!(await getValid2faSession(req)),
  });
});

// ── POST /api/admin/security/2fa/setup ─────────────────────────────
// Generates a fresh secret + QR code (NOT yet enabled — must verify first)
router.post("/2fa/setup", async (req: AuthRequest, res) => {
  try {
    const [u] = await db.select({
      email: usersTable.email,
      twoFaEnabled: usersTable.twoFaEnabled,
    }).from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
    if (!u) return res.status(404).json({ message: "Không tìm thấy" });
    if (u.twoFaEnabled) return res.status(400).json({ message: "2FA đã được kích hoạt — vô hiệu hoá trước khi cài đặt lại" });

    const secret = authenticator.generateSecret();
    const otpauth = authenticator.keyuri(u.email, ISSUER, secret);
    const qrDataUrl = await QRCode.toDataURL(otpauth, { margin: 1, width: 240 });

    // Store secret as PENDING (still un-enabled). It overwrites any prior pending.
    await db.update(usersTable).set({ twoFaSecret: secret, twoFaEnabled: false })
      .where(eq(usersTable.id, req.userId!));

    res.json({ secret, otpauthUrl: otpauth, qrDataUrl });
  } catch (err) {
    logger.error({ err }, "2fa setup failed");
    res.status(500).json({ message: "Không tạo được mã 2FA" });
  }
});

// ── POST /api/admin/security/2fa/enable ────────────────────────────
// Verifies the TOTP code matches the pending secret and turns 2FA ON.
router.post("/2fa/enable", async (req: AuthRequest, res) => {
  const code = String(req.body?.code ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return res.status(400).json({ message: "Mã 2FA phải gồm 6 chữ số" });

  const [u] = await db.select({
    secret: usersTable.twoFaSecret,
    enabled: usersTable.twoFaEnabled,
  }).from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
  if (!u?.secret) return res.status(400).json({ message: "Chưa có mã 2FA — vui lòng quét QR trước" });
  if (u.enabled) return res.status(400).json({ message: "2FA đã được kích hoạt" });

  if (!authenticator.check(code, u.secret)) {
    return res.status(400).json({ message: "Mã 2FA không đúng — vui lòng kiểm tra giờ thiết bị" });
  }

  await db.update(usersTable).set({
    twoFaEnabled: true,
    twoFaEnabledAt: new Date(),
  }).where(eq(usersTable.id, req.userId!));

  // Issue a 2FA session immediately so the admin doesn't have to re-enter right after enabling
  const sessionToken = await issue2faSession(req.userId!);
  res.json({ success: true, twoFaSessionToken: sessionToken, expiresInMinutes: TWO_FA_SESSION_TTL_MIN });
});

// ── POST /api/admin/security/2fa/verify ────────────────────────────
// Issues a short-lived 2fa session token (10 min) to gate sensitive actions
router.post("/2fa/verify", async (req: AuthRequest, res) => {
  const code = String(req.body?.code ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return res.status(400).json({ message: "Mã 2FA phải gồm 6 chữ số" });

  const [u] = await db.select({
    secret: usersTable.twoFaSecret,
    enabled: usersTable.twoFaEnabled,
  }).from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
  if (!u?.enabled || !u.secret) return res.status(400).json({ message: "2FA chưa được kích hoạt" });

  if (!authenticator.check(code, u.secret)) {
    return res.status(400).json({ message: "Mã 2FA không đúng" });
  }

  const sessionToken = await issue2faSession(req.userId!);
  res.json({ success: true, twoFaSessionToken: sessionToken, expiresInMinutes: TWO_FA_SESSION_TTL_MIN });
});

// ── POST /api/admin/security/2fa/disable ───────────────────────────
// Requires the current TOTP code to disable
router.post("/2fa/disable", async (req: AuthRequest, res) => {
  const code = String(req.body?.code ?? "").replace(/\s/g, "");
  const [u] = await db.select({
    secret: usersTable.twoFaSecret,
    enabled: usersTable.twoFaEnabled,
  }).from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
  if (!u?.enabled || !u.secret) return res.status(400).json({ message: "2FA không bật" });

  if (!/^\d{6}$/.test(code) || !authenticator.check(code, u.secret)) {
    return res.status(400).json({ message: "Mã xác thực không đúng" });
  }

  await db.update(usersTable).set({
    twoFaEnabled: false,
    twoFaSecret: null,
    twoFaEnabledAt: null,
  }).where(eq(usersTable.id, req.userId!));

  await pool.query("DELETE FROM admin_2fa_sessions WHERE user_id = $1", [req.userId!]);

  res.json({ success: true });
});

// ── Helpers ────────────────────────────────────────────────────────
async function issue2faSession(userId: number): Promise<string> {
  const token = "2fa_" + randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + TWO_FA_SESSION_TTL_MIN * 60 * 1000);
  await pool.query(
    "INSERT INTO admin_2fa_sessions (user_id, session_token, expires_at) VALUES ($1, $2, $3)",
    [userId, token, expiresAt]
  );
  // Cleanup expired sessions opportunistically
  await pool.query("DELETE FROM admin_2fa_sessions WHERE expires_at < NOW()");
  return token;
}

async function getValid2faSession(req: Request): Promise<string | null> {
  const userId = (req as AuthRequest).userId;
  if (!userId) return null;
  const headerToken = String(req.headers["x-2fa-token"] ?? "").trim();
  if (!headerToken) return null;
  const { rows } = await pool.query<{ id: number }>(
    "SELECT id FROM admin_2fa_sessions WHERE user_id = $1 AND session_token = $2 AND expires_at > NOW()",
    [userId, headerToken]
  );
  return rows.length > 0 ? headerToken : null;
}

/**
 * Middleware: gate sensitive admin actions behind a recent 2FA verification.
 * - Always passes if the admin user does NOT have 2FA enabled (graceful onboarding).
 * - Otherwise requires header `X-2FA-Token: <session>` from /2fa/verify (or /enable).
 * Mount AFTER requireAuth + requireAdmin.
 */
export async function require2faRecent(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.userId) return res.status(401).json({ message: "Chưa xác thực" });
  const [u] = await db.select({ enabled: usersTable.twoFaEnabled })
    .from(usersTable).where(eq(usersTable.id, req.userId)).limit(1);
  if (!u?.enabled) return next(); // 2FA not configured → allow (admin should set up ASAP)

  const valid = await getValid2faSession(req);
  if (!valid) {
    return res.status(401).json({
      message: "Cần xác thực 2FA gần đây để thực hiện thao tác này",
      code: "TWO_FA_REQUIRED",
    });
  }
  next();
}

export default router;
