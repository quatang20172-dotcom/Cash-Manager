import type { Request, Response, NextFunction } from "express";
import { resolveSession } from "../lib/auth-sessions";

export interface AuthRequest extends Request {
  userId?: number;
  userRole?: string;
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const session = await resolveSession(req);
  if (!session) {
    res.status(401).json({ message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại." });
    return;
  }
  req.userId = session.id;
  req.userRole = session.role;
  next();
}

export function requireSeller(req: AuthRequest, res: Response, next: NextFunction) {
  if (req.userRole !== "seller" && req.userRole !== "admin") {
    res.status(403).json({ message: "Chỉ dành cho nhà bán hàng" });
    return;
  }
  next();
}

// Old OTP sessions were created without a delivery provider; they must never
// grant access to wallet data. Verified phone login now creates a real session.
export const requireAuthOrOtp = requireAuth;

export async function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  const session = await resolveSession(req);
  if (session) {
    req.userId = session.id;
    req.userRole = session.role;
  }
  next();
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (req.userRole !== "admin") {
    res.status(403).json({ message: "Chỉ dành cho quản trị viên" });
    return;
  }
  next();
}
