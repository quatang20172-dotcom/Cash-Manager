import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Request, Response } from "express";
import { pool } from "@workspace/db";

const scrypt = promisify(scryptCallback);
export const SESSION_COOKIE = "scm_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const hashToken = (value: string) => createHash("sha256").update(value).digest("hex");
export const randomToken = () => randomBytes(32).toString("base64url");
export const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/api/auth",
};

export function readCookie(req: Request, key: string): string | undefined {
  const value = req.headers.cookie?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${key}=`));
  if (!value) return;
  try { return decodeURIComponent(value.slice(key.length + 1)); } catch { return; }
}

export function requestToken(req: Request): string | undefined {
  if (req.headers.authorization !== undefined) {
    return req.headers.authorization.startsWith("Bearer ") ? req.headers.authorization.slice(7) : undefined;
  }
  return readCookie(req, SESSION_COOKIE);
}

export async function createSession(userId: number, res: Response): Promise<string> {
  const token = `scm_${randomToken()}`;
  await pool.query(
    "INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)",
    [hashToken(token), userId, new Date(Date.now() + SESSION_TTL_MS)],
  );
  // Bearer tokens remain available for existing API clients. Cookies are used
  // only for same-origin OAuth navigation and are never a replacement identity.
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_TTL_MS });
  return token;
}

export async function resolveSession(req: Request) {
  const token = requestToken(req);
  if (!token || !/^scm_[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const { rows } = await pool.query<{ id: number; role: string; created_at: Date; token_hash: string }>(
    `SELECT u.id, u.role, s.created_at, s.token_hash
     FROM auth_sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > NOW()`,
    [hashToken(token)],
  );
  return rows[0] ?? null;
}

export async function revokeSession(req: Request, res: Response) {
  const token = requestToken(req);
  if (token) await pool.query("UPDATE auth_sessions SET revoked_at = NOW() WHERE token_hash = $1", [hashToken(token)]);
  res.clearCookie(SESSION_COOKIE, cookieOptions);
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64) as Buffer;
  return `scrypt:${salt}:${key.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (stored.startsWith("scrypt:")) {
    const [, salt, hex] = stored.split(":");
    if (!salt || !hex || !/^[a-f0-9]{128}$/.test(hex)) return false;
    const key = await scrypt(password, salt, 64) as Buffer;
    return timingSafeEqual(key, Buffer.from(hex, "hex"));
  }
  // Upgrade legacy password hashes only after proof of the old password.
  if (!/^[a-f0-9]{64}$/.test(stored)) return false;
  const legacy = createHash("sha256").update(password + "scm-secret").digest();
  return timingSafeEqual(legacy, Buffer.from(stored, "hex"));
}
