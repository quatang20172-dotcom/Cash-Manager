import { Router } from "express";
import { db, usersTable, pool } from "@workspace/db";
import { eq } from "drizzle-orm";
import crypto from "crypto";

const router = Router();

function generateOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function generateSessionToken(): string {
  return "otp_" + crypto.randomBytes(24).toString("hex");
}

// POST /api/otp/request  {phone}
router.post("/request", async (req, res) => {
  const { phone } = req.body as { phone?: string };
  if (!phone || !/^0\d{9}$/.test(phone.replace(/\s/g, ""))) {
    res.status(400).json({ message: "Số điện thoại không hợp lệ (VD: 0912345678)" });
    return;
  }

  const normalizedPhone = phone.replace(/\s/g, "");

  const [user] = await db.select({ id: usersTable.id, name: usersTable.name })
    .from(usersTable).where(eq(usersTable.phone, normalizedPhone)).limit(1);

  if (!user) {
    res.status(404).json({ message: "Số điện thoại chưa đăng ký tài khoản ShopeeCash" });
    return;
  }

  // Rate limit: max 3 per 10 minutes
  const { rows: recentRows } = await pool.query(
    "SELECT COUNT(*) AS cnt FROM otp_sessions WHERE phone = $1 AND created_at > NOW() - INTERVAL '10 minutes'",
    [normalizedPhone]
  );
  if (Number(recentRows[0].cnt) >= 3) {
    res.status(429).json({ message: "Bạn đã gửi OTP quá nhiều lần. Vui lòng chờ 10 phút." });
    return;
  }

  const code = generateOtp();
  await pool.query(
    "INSERT INTO otp_sessions (phone, code, expires_at) VALUES ($1, $2, NOW() + INTERVAL '5 minutes')",
    [normalizedPhone, code]
  );

  // TODO: Integrate Zalo ZNS API here to send real OTP to user's Zalo
  // Example: await sendZaloOtp(normalizedPhone, code);
  req.log.info({ phone: normalizedPhone, code }, "OTP generated — integrate Zalo ZNS for production");

  const isDev = process.env.NODE_ENV !== "production";
  res.json({
    message: `Mã OTP 6 số đã gửi về Zalo ${normalizedPhone.slice(0, 3)}****${normalizedPhone.slice(-3)}`,
    userName: user.name,
    ...(isDev ? { _devCode: code } : {}),
  });
});

// POST /api/otp/verify  {phone, code}
router.post("/verify", async (req, res) => {
  const { phone, code } = req.body as { phone?: string; code?: string };
  if (!phone || !code) {
    res.status(400).json({ message: "Thiếu số điện thoại hoặc mã OTP" });
    return;
  }

  const normalizedPhone = phone.replace(/\s/g, "");

  const { rows } = await pool.query<{
    id: number; code: string;
  }>(
    `SELECT id, code FROM otp_sessions
     WHERE phone = $1 AND verified_at IS NULL AND expires_at > NOW()
     ORDER BY created_at DESC LIMIT 1`,
    [normalizedPhone]
  );

  if (!rows.length) {
    res.status(400).json({ message: "Mã OTP không tồn tại hoặc đã hết hạn (5 phút)" });
    return;
  }

  if (rows[0].code !== code.trim()) {
    res.status(400).json({ message: "Mã OTP không đúng. Vui lòng kiểm tra lại." });
    return;
  }

  const sessionToken = generateSessionToken();

  await pool.query(
    "UPDATE otp_sessions SET verified_at = NOW(), session_token = $1 WHERE id = $2",
    [sessionToken, rows[0].id]
  );

  const [user] = await db.select({ id: usersTable.id, name: usersTable.name })
    .from(usersTable).where(eq(usersTable.phone, normalizedPhone)).limit(1);

  res.json({
    sessionToken,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    userId: user?.id,
    userName: user?.name,
    phone: normalizedPhone,
  });
});

export default router;
