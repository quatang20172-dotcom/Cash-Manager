import { Router } from "express";
import { db, usersTable, walletsTable, sellerFundsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { createHash, randomBytes } from "crypto";
import { AuthRegisterBody, AuthLoginBody } from "@workspace/api-zod";

const router = Router();

function hashPassword(password: string): string {
  return createHash("sha256").update(password + process.env.SESSION_SECRET || "scm-secret").digest("hex");
}

function generateToken(userId: number): string {
  return Buffer.from(`${userId}:${randomBytes(16).toString("hex")}`).toString("base64");
}

function generateReferralCode(): string {
  return randomBytes(4).toString("hex").toUpperCase();
}

router.post("/register", async (req, res) => {
  const parsed = AuthRegisterBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Dữ liệu không hợp lệ", errors: parsed.error.issues });
    return;
  }

  const { email, password, name, role = "shopper", referralCode: referredCode } = parsed.data;

  const existing = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);
  if (existing.length > 0) {
    res.status(409).json({ message: "Email đã được sử dụng" });
    return;
  }

  const referralCode = generateReferralCode();
  const passwordHash = hashPassword(password);

  const [user] = await db.insert(usersTable).values({
    email,
    passwordHash,
    name,
    role: role as "shopper" | "seller",
    referralCode,
    referredByCode: referredCode,
  }).returning();

  await db.insert(walletsTable).values({ userId: user.id });
  if (user.role === "seller") {
    await db.insert(sellerFundsTable).values({ sellerId: user.id });
  }

  const token = generateToken(user.id);

  res.status(201).json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      referralCode: user.referralCode,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
    },
    token,
  });
});

router.post("/login", async (req, res) => {
  const parsed = AuthLoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Dữ liệu không hợp lệ" });
    return;
  }

  const { email, password } = parsed.data;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);

  if (!user || user.passwordHash !== hashPassword(password)) {
    res.status(401).json({ message: "Email hoặc mật khẩu không đúng" });
    return;
  }

  const token = generateToken(user.id);

  res.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      referralCode: user.referralCode,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
    },
    token,
  });
});

router.post("/logout", (req, res) => {
  res.json({ message: "Đăng xuất thành công" });
});

router.get("/me", async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ message: "Chưa xác thực" });
    return;
  }

  const token = authHeader.slice(7);
  try {
    const decoded = Buffer.from(token, "base64").toString("utf-8");
    const userId = parseInt(decoded.split(":")[0]);

    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user) {
      res.status(401).json({ message: "Token không hợp lệ" });
      return;
    }

    res.json({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      referralCode: user.referralCode,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
    });
  } catch {
    res.status(401).json({ message: "Token không hợp lệ" });
  }
});

export default router;
