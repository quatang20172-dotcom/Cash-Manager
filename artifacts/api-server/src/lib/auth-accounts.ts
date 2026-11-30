import { randomBytes, randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { hashToken } from "./auth-sessions";

export class AuthFailure extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

export const normalizePhone = (phone: string) => {
  const digits = phone.replace(/[\s()+-]/g, "");
  if (/^84[35789]\d{8}$/.test(digits)) return `0${digits.slice(2)}`;
  if (/^0[35789]\d{8}$/.test(digits)) return digits;
  throw new AuthFailure(400, "INVALID_PHONE", "Số điện thoại Việt Nam không hợp lệ.");
};

export function formatUser(user: typeof usersTable.$inferSelect) {
  return {
    id: user.id, email: user.email, name: user.name, phone: user.phone,
    role: user.role, referralCode: user.referralCode, referredByCode: user.referredByCode,
    avatarUrl: user.avatarUrl, momoPhone: user.momoPhone, bankName: user.bankName,
    bankAccount: user.bankAccount, bankOwnerName: user.bankOwnerName, createdAt: user.createdAt,
  };
}

export async function getPublicUser(userId: number) {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user) throw new AuthFailure(401, "INVALID_SESSION", "Không tìm thấy tài khoản.");
  return formatUser(user);
}

export async function createAccount(client: PoolClient, input: {
  email: string; passwordHash: string; name: string; phone?: string;
  role: "shopper" | "seller"; referralCode?: string; avatarUrl?: string;
}) {
  await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`email:${input.email.toLowerCase()}`]);
  if (input.phone) {
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`phone:${input.phone}`]);
  }
  const existing = await client.query(
    "SELECT id FROM users WHERE LOWER(email) = LOWER($1) OR ($2::text IS NOT NULL AND phone = $2) LIMIT 1",
    [input.email, input.phone ?? null],
  );
  if (existing.rowCount) {
    throw new AuthFailure(409, "ACCOUNT_LINK_REQUIRED", "Email hoặc số điện thoại đã có tài khoản. Hãy đăng nhập bằng mật khẩu hiện tại rồi liên kết tại Tài khoản → Bảo mật.");
  }
  let referredByCode: string | null = null;
  if (input.referralCode) {
    const referral = await client.query("SELECT referral_code FROM users WHERE referral_code = $1", [input.referralCode.toUpperCase()]);
    if (!referral.rowCount) throw new AuthFailure(400, "INVALID_REFERRAL", "Mã giới thiệu không tồn tại.");
    referredByCode = referral.rows[0].referral_code;
  }
  const { rows } = await client.query<{ id: number }>(
    `INSERT INTO users (email, password_hash, name, phone, role, referral_code, referred_by_code, avatar_url)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
    [input.email.toLowerCase(), input.passwordHash, input.name, input.phone ?? null, input.role,
      randomBytes(8).toString("hex").toUpperCase(), referredByCode, input.avatarUrl ?? null],
  );
  const id = rows[0].id;
  await client.query("INSERT INTO wallets (user_id) VALUES ($1)", [id]);
  if (input.role === "seller") await client.query("INSERT INTO seller_funds (seller_id) VALUES ($1)", [id]);
  return id;
}

export async function resolveExternalIdentity(client: PoolClient, identity: {
  provider: "google" | "facebook" | "phone" | "zalo"; subject: string;
  email?: string; phone?: string; name?: string; avatarUrl?: string;
}, options: { intent: "login" | "register" | "link"; role?: "shopper" | "seller"; name?: string; referralCode?: string; linkUserId?: number }) {
  await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`identity:${identity.provider}:${identity.subject}`]);
  const existing = await client.query<{ user_id: number }>(
    "SELECT user_id FROM auth_identities WHERE provider = $1 AND subject = $2",
    [identity.provider, identity.subject],
  );
  if (existing.rows[0]) {
    if (options.intent === "link" && existing.rows[0].user_id !== options.linkUserId) {
      throw new AuthFailure(409, "IDENTITY_IN_USE", "Phương thức này đã liên kết với tài khoản khác.");
    }
    return existing.rows[0].user_id;
  }
  let userId: number;
  if (options.intent === "link") {
    if (!options.linkUserId) throw new AuthFailure(401, "LOGIN_REQUIRED", "Hãy đăng nhập trước khi liên kết.");
    userId = options.linkUserId;
    const duplicate = await client.query("SELECT id FROM auth_identities WHERE user_id = $1 AND provider = $2", [userId, identity.provider]);
    if (duplicate.rowCount) throw new AuthFailure(409, "PROVIDER_ALREADY_LINKED", "Tài khoản đã liên kết phương thức này.");
    // A phone recorded on another legacy account is not proof of ownership of
    // that account; do not let linking bypass the legacy-account collision gate.
    if (identity.phone) {
      const owner = await client.query("SELECT id FROM users WHERE phone = $1 AND id <> $2", [identity.phone, userId]);
      if (owner.rowCount) throw new AuthFailure(409, "ACCOUNT_LINK_REQUIRED", "Số điện thoại thuộc tài khoản khác. Hãy đăng nhập đúng tài khoản cũ để liên kết.");
    }
  } else {
    if (options.intent !== "register") throw new AuthFailure(404, "SIGNUP_REQUIRED", "Phương thức này chưa có tài khoản. Hãy chọn Đăng ký để tạo tài khoản mới, hoặc liên kết sau khi đăng nhập tài khoản cũ.");
    userId = await createAccount(client, {
      email: identity.email ?? `${identity.provider}-${hashToken(identity.subject).slice(0, 32)}@users.invalid`,
      passwordHash: `external:${randomBytes(32).toString("hex")}`,
      name: options.name?.trim() || identity.name?.trim() || "Thành viên ShopeeCash",
      phone: identity.phone, role: options.role ?? "shopper", referralCode: options.referralCode,
      avatarUrl: identity.avatarUrl,
    });
  }
  await client.query(
    "INSERT INTO auth_identities (id, user_id, provider, subject) VALUES ($1,$2,$3,$4)",
    [randomUUID(), userId, identity.provider, identity.subject],
  );
  return userId;
}
