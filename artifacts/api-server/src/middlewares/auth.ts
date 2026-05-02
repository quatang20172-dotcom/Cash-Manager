import { Request, Response, NextFunction } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { pool } from "@workspace/db";

export interface AuthRequest extends Request {
  userId?: number;
  userRole?: string;
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ message: "Chưa xác thực" });
    return;
  }

  const token = authHeader.slice(7);
  try {
    const decoded = Buffer.from(token, "base64").toString("utf-8");
    const userId = parseInt(decoded.split(":")[0]);

    const [user] = await db.select({ id: usersTable.id, role: usersTable.role })
      .from(usersTable).where(eq(usersTable.id, userId)).limit(1);

    if (!user) {
      res.status(401).json({ message: "Token không hợp lệ" });
      return;
    }

    req.userId = user.id;
    req.userRole = user.role;
    next();
  } catch {
    res.status(401).json({ message: "Token không hợp lệ" });
  }
}

export function requireSeller(req: AuthRequest, res: Response, next: NextFunction) {
  if (req.userRole !== "seller" && req.userRole !== "admin") {
    res.status(403).json({ message: "Chỉ dành cho nhà bán hàng" });
    return;
  }
  next();
}

// Accepts either Bearer login token OR OTP session token (otp_...)
export async function requireAuthOrOtp(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ message: "Cần đăng nhập hoặc xác thực OTP để thực hiện thao tác này" });
    return;
  }

  const token = authHeader.slice(7);

  // OTP session token
  if (token.startsWith("otp_")) {
    const { rows } = await pool.query<{ id: number; phone: string }>(
      `SELECT os.id, os.phone FROM otp_sessions os
       WHERE os.session_token = $1 AND os.verified_at IS NOT NULL AND os.expires_at > NOW()
       LIMIT 1`,
      [token]
    );
    if (!rows.length) {
      res.status(401).json({ message: "Phiên xác thực OTP đã hết hạn. Vui lòng xác thực lại." });
      return;
    }
    const [user] = await db.select({ id: usersTable.id })
      .from(usersTable).where(eq(usersTable.phone, rows[0].phone)).limit(1);
    if (!user) {
      res.status(401).json({ message: "Không tìm thấy tài khoản cho số điện thoại này" });
      return;
    }
    req.userId = user.id;
    req.userRole = "otp_verified";
    next();
    return;
  }

  // Regular Bearer login token
  try {
    const decoded = Buffer.from(token, "base64").toString("utf-8");
    const userId = parseInt(decoded.split(":")[0]);
    const [user] = await db.select({ id: usersTable.id, role: usersTable.role })
      .from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user) {
      res.status(401).json({ message: "Token không hợp lệ" });
      return;
    }
    req.userId = user.id;
    req.userRole = user.role;
    next();
  } catch {
    res.status(401).json({ message: "Token không hợp lệ" });
  }
}

// Like requireAuth but doesn't reject — just attaches userId if token is valid
export async function optionalAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    next();
    return;
  }
  const token = authHeader.slice(7);
  try {
    const decoded = Buffer.from(token, "base64").toString("utf-8");
    const userId = parseInt(decoded.split(":")[0]);
    const [user] = await db.select({ id: usersTable.id, role: usersTable.role })
      .from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (user) {
      req.userId = user.id;
      req.userRole = user.role;
    }
  } catch {
    // ignore invalid tokens
  }
  next();
}
