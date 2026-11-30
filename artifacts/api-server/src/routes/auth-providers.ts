import { Router } from "express";
import { pool } from "@workspace/db";
import { AuthFirebaseBody, AuthExchangeBody } from "@workspace/api-zod";
import { rateLimit } from "express-rate-limit";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { getProviderConfig, getAuthOrigin, verifyFirebaseToken } from "../lib/auth-providers";
import { AuthFailure, getPublicUser, normalizePhone, resolveExternalIdentity } from "../lib/auth-accounts";
import { cookieOptions, createSession, hashToken, randomToken, readCookie, resolveSession } from "../lib/auth-sessions";
import { createHash } from "node:crypto";
import { z } from "zod/v4";

const router = Router();
const providerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: "draft-7", legacyHeaders: false,
  message: { message: "Quá nhiều yêu cầu xác thực. Vui lòng thử lại sau." },
});
const OAUTH_COOKIE = "scm_oauth_browser";
const isFresh = (session: { created_at: Date }) => new Date(session.created_at).getTime() > Date.now() - 10 * 60 * 1000;

router.get("/providers", (_req, res) => { res.json(getProviderConfig()); });
router.get("/identities", requireAuth, async (req: AuthRequest, res) => {
  const { rows } = await pool.query("SELECT provider, created_at AS \"createdAt\" FROM auth_identities WHERE user_id = $1 ORDER BY created_at", [req.userId]);
  res.json(rows);
});

router.post("/firebase", providerLimiter, async (req, res) => {
  const parsed = AuthFirebaseBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ message: "Dữ liệu xác thực không hợp lệ." }); return; }
  const config = getProviderConfig();
  if (!config.google.enabled && !config.facebook.enabled && !config.phone.enabled) {
    res.status(503).json({ code: "PROVIDER_NOT_CONFIGURED", message: "Google, Facebook và SMS chưa được cấu hình. Vui lòng dùng email và mật khẩu." }); return;
  }
  const client = await pool.connect();
  try {
    const { decoded, provider } = await verifyFirebaseToken(parsed.data.idToken);
    const session = parsed.data.intent === "link" ? await resolveSession(req) : null;
    if (parsed.data.intent === "link" && (!session || !isFresh(session))) {
      throw new AuthFailure(401, "RECENT_LOGIN_REQUIRED", "Hãy đăng nhập lại tài khoản hiện tại rồi liên kết trong vòng 10 phút.");
    }
    const phone = provider === "phone" && decoded.phone_number ? normalizePhone(decoded.phone_number) : undefined;
    if (provider === "phone" && !phone) throw new AuthFailure(401, "INVALID_PHONE", "Nhà cung cấp chưa xác nhận số điện thoại.");
    await client.query("BEGIN");
    const userId = await resolveExternalIdentity(client, {
      provider, subject: decoded.uid,
      email: decoded.email_verified ? decoded.email : undefined,
      phone, name: decoded.name, avatarUrl: decoded.picture,
    }, { ...parsed.data, linkUserId: session?.id });
    await client.query("COMMIT");
    res.json({ user: await getPublicUser(userId), token: await createSession(userId, res) });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error instanceof AuthFailure) { res.status(error.status).json({ code: error.code, message: error.message }); return; }
    req.log.error({ err: error }, "Provider authentication failed");
    res.status(500).json({ message: "Chưa thể hoàn tất đăng nhập. Vui lòng thử lại." });
  } finally { client.release(); }
});

router.get("/zalo/start", providerLimiter, async (req, res) => {
  if (!getProviderConfig().zalo.enabled) {
    res.status(503).json({ code: "PROVIDER_NOT_CONFIGURED", message: "Zalo chưa được cấu hình. Vui lòng xem hướng dẫn thiết lập." }); return;
  }
  const intent = req.query.intent ?? "login";
  const role = req.query.role ?? "shopper";
  const referral = typeof req.query.referralCode === "string" ? req.query.referralCode : undefined;
  if (!["login", "register", "link"].includes(String(intent)) || !["shopper", "seller"].includes(String(role)) ||
      (referral && !/^[a-zA-Z0-9_-]{1,40}$/.test(referral))) {
    res.status(400).json({ message: "Yêu cầu đăng nhập không hợp lệ." }); return;
  }
  const session = intent === "link" ? await resolveSession(req) : null;
  if (intent === "link" && (!session || !isFresh(session))) {
    res.redirect("/login?auth_error=RECENT_LOGIN_REQUIRED"); return;
  }
  const state = randomToken();
  const browser = randomToken();
  const verifier = randomToken(); // 43 base64url characters per Zalo PKCE.
  await pool.query(
    `INSERT INTO auth_oauth_states
     (state_hash, browser_hash, verifier, intent, role, referral_code, user_id, session_hash, expires_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW() + INTERVAL '10 minutes')`,
    [hashToken(state), hashToken(browser), verifier, intent, role, referral ?? null, session?.id ?? null, session?.token_hash ?? null],
  );
  res.cookie(OAUTH_COOKIE, browser, { ...cookieOptions, maxAge: 10 * 60 * 1000 });
  const url = new URL("https://oauth.zaloapp.com/v4/permission");
  url.search = new URLSearchParams({
    app_id: process.env.ZALO_APP_ID!, redirect_uri: `${getAuthOrigin()}/api/auth/zalo/callback`,
    state, code_challenge: createHash("sha256").update(verifier, "ascii").digest("base64url"),
  }).toString();
  res.redirect(url.toString());
});

router.get("/zalo/callback", providerLimiter, async (req, res) => {
  res.setHeader("Referrer-Policy", "no-referrer");
  const client = await pool.connect();
  try {
    if (!getProviderConfig().zalo.enabled) throw new AuthFailure(503, "PROVIDER_NOT_CONFIGURED", "Zalo chưa được cấu hình.");
    const state = req.query.state;
    const browser = readCookie(req, OAUTH_COOKIE);
    if (typeof state !== "string" || state.length > 128 || !browser) throw new AuthFailure(400, "INVALID_STATE", "Phiên Zalo không hợp lệ.");
    // Consume once, even if provider denied authorization or code exchange fails.
    const result = await client.query(
      `DELETE FROM auth_oauth_states WHERE state_hash=$1 AND browser_hash=$2 AND expires_at > NOW() RETURNING *`,
      [hashToken(state), hashToken(browser)],
    );
    const attempt = result.rows[0];
    if (!attempt) throw new AuthFailure(400, "INVALID_STATE", "Phiên Zalo đã hết hạn.");
    if (req.query.error || typeof req.query.code !== "string" || req.query.code.length > 2048) {
      throw new AuthFailure(400, "PROVIDER_CANCELLED", "Đăng nhập Zalo đã bị hủy.");
    }
    if (attempt.intent === "link") {
      const session = await resolveSession(req);
      if (!session || session.id !== attempt.user_id || session.token_hash !== attempt.session_hash || !isFresh(session)) {
        throw new AuthFailure(401, "RECENT_LOGIN_REQUIRED", "Hãy đăng nhập lại trước khi liên kết.");
      }
    }
    const tokenResponse = await fetch("https://oauth.zaloapp.com/v4/access_token", {
      method: "POST", signal: AbortSignal.timeout(15000),
      headers: { "Content-Type": "application/x-www-form-urlencoded", secret_key: process.env.ZALO_APP_SECRET! },
      body: new URLSearchParams({ code: req.query.code, app_id: process.env.ZALO_APP_ID!, grant_type: "authorization_code", code_verifier: attempt.verifier }),
    });
    const token = z.object({ access_token: z.string().min(1) }).safeParse(await tokenResponse.json());
    if (!tokenResponse.ok || !token.success) throw new AuthFailure(401, "PROVIDER_FAILED", "Zalo không chấp nhận xác thực.");
    const profileUrl = new URL("https://graph.zalo.me/v2.0/me");
    profileUrl.searchParams.set("fields", "id,name,picture");
    const profileResponse = await fetch(profileUrl, {
      signal: AbortSignal.timeout(15000), headers: { access_token: token.data.access_token },
    });
    const profile = z.object({
      id: z.union([z.string().min(1), z.number()]),
      name: z.string().optional(),
      picture: z.object({ data: z.object({ url: z.url().optional() }).optional() }).optional(),
      error: z.unknown().optional(),
    }).safeParse(await profileResponse.json());
    if (!profileResponse.ok || !profile.success || profile.data.error) throw new AuthFailure(401, "PROVIDER_FAILED", "Không lấy được hồ sơ Zalo.");
    await client.query("BEGIN");
    const userId = await resolveExternalIdentity(client, {
      provider: "zalo", subject: String(profile.data.id), name: profile.data.name,
      avatarUrl: profile.data.picture?.data?.url,
    }, { intent: attempt.intent, role: attempt.role, referralCode: attempt.referral_code ?? undefined, linkUserId: attempt.user_id ?? undefined });
    const code = randomToken();
    await client.query(
      "INSERT INTO auth_exchanges (code_hash, browser_hash, user_id, expires_at) VALUES ($1,$2,$3,NOW()+INTERVAL '2 minutes')",
      [hashToken(code), hashToken(browser), userId],
    );
    await client.query("COMMIT");
    res.redirect(`/login?auth_code=${encodeURIComponent(code)}`);
  } catch (error) {
    await client.query("ROLLBACK");
    // Provider responses and OAuth codes are never logged.
    const code = error instanceof AuthFailure ? error.code : "PROVIDER_FAILED";
    res.clearCookie(OAUTH_COOKIE, cookieOptions);
    res.redirect(`/login?auth_error=${encodeURIComponent(code)}`);
  } finally { client.release(); }
});

router.post("/exchange", providerLimiter, async (req, res) => {
  const parsed = AuthExchangeBody.safeParse(req.body);
  const browser = readCookie(req, OAUTH_COOKIE);
  if (!parsed.success || !browser) { res.status(401).json({ message: "Phiên xác thực không hợp lệ hoặc đã hết hạn." }); return; }
  const { rows } = await pool.query<{ user_id: number }>(
    "DELETE FROM auth_exchanges WHERE code_hash=$1 AND browser_hash=$2 AND expires_at > NOW() RETURNING user_id",
    [hashToken(parsed.data.code), hashToken(browser)],
  );
  res.clearCookie(OAUTH_COOKIE, cookieOptions);
  if (!rows[0]) { res.status(401).json({ message: "Mã đăng nhập đã hết hạn hoặc đã được sử dụng." }); return; }
  res.json({ user: await getPublicUser(rows[0].user_id), token: await createSession(rows[0].user_id, res) });
});

export default router;
