import { Router } from "express";
import { pool } from "@workspace/db";
import { AuthRegisterBody, AuthLoginBody } from "@workspace/api-zod";
import { rateLimit } from "express-rate-limit";
import { createSession, hashPassword, verifyPassword, revokeSession } from "../lib/auth-sessions";
import { AuthFailure, createAccount, getPublicUser, normalizePhone } from "../lib/auth-accounts";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import providersRouter from "./auth-providers";

const router = Router();
router.use((_req, res, next) => { res.setHeader("Cache-Control", "no-store"); next(); });
router.use((req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) { next(); return; }
  const origin = req.get("origin");
  let sameOrigin = !origin;
  if (origin) {
    try {
      sameOrigin = new URL(origin).host === req.get("host") || origin === process.env.AUTH_PUBLIC_ORIGIN;
    } catch { sameOrigin = false; }
  }
  if (!sameOrigin || req.get("sec-fetch-site") === "cross-site") {
    res.status(403).json({ message: "Yêu cầu xác thực phải được gửi từ chính ứng dụng." });
    return;
  }
  next();
});
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: "draft-7", legacyHeaders: false,
  message: { message: "Quá nhiều lần thử. Vui lòng chờ 15 phút rồi thử lại." },
});
router.use(providersRouter);

router.post("/register", loginLimiter, async (req, res) => {
  const parsed = AuthRegisterBody.safeParse(req.body);
  if (!parsed.success || parsed.data.name.trim().length < 2) {
    res.status(400).json({ message: "Vui lòng kiểm tra thông tin. Mật khẩu cần ít nhất 8 ký tự." });
    return;
  }
  const { email, password, name, role = "shopper", referralCode } = parsed.data;
  const client = await pool.connect();
  try {
    const phone = parsed.data.phone ? normalizePhone(parsed.data.phone) : undefined;
    const passwordHash = await hashPassword(password);
    await client.query("BEGIN");
    const userId = await createAccount(client, { email: email.trim(), passwordHash, name: name.trim(), role, phone, referralCode });
    await client.query("COMMIT");
    const user = await getPublicUser(userId);
    const token = await createSession(userId, res);
    res.status(201).json({ user, token });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error instanceof AuthFailure) { res.status(error.status).json({ code: error.code, message: error.message }); return; }
    req.log.error({ err: error }, "Registration failed");
    res.status(500).json({ message: "Không thể tạo tài khoản. Vui lòng thử lại." });
  } finally { client.release(); }
});

router.post("/login", loginLimiter, async (req, res) => {
  const parsed = AuthLoginBody.safeParse(req.body);
  if (!parsed.success || parsed.data.password.length > 1024) {
    res.status(400).json({ message: "Dữ liệu không hợp lệ." }); return;
  }
  const { rows } = await pool.query(
    "SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 2", [parsed.data.email.trim()],
  );
  const user = rows.length === 1 ? rows[0] : null;
  // Do comparable work for nonexistent accounts as well.
  const valid = await verifyPassword(parsed.data.password, user?.password_hash ?? `scrypt:00000000000000000000000000000000:${"0".repeat(128)}`);
  if (!user || !valid) {
    res.status(401).json({ message: "Email hoặc mật khẩu không đúng." }); return;
  }
  if (!user.password_hash.startsWith("scrypt:")) {
    const upgraded = await hashPassword(parsed.data.password);
    await pool.query("UPDATE users SET password_hash = $1 WHERE id = $2 AND password_hash = $3", [upgraded, user.id, user.password_hash]);
  }
  const token = await createSession(user.id, res);
  res.json({ user: await getPublicUser(user.id), token });
});

router.post("/logout", async (req, res) => {
  await revokeSession(req, res);
  res.json({ message: "Đăng xuất thành công." });
});

router.get("/me", requireAuth, async (req: AuthRequest, res) => {
  res.json(await getPublicUser(req.userId!));
});

export default router;
