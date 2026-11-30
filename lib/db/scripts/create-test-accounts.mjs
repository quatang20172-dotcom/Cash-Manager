import pg from "pg";
import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";

if (process.env.NODE_ENV === "production" || process.env.REPLIT_DEPLOYMENT === "1") {
  throw new Error("Test accounts can only be created in development.");
}
const password = process.env.SHOPCASH_TEST_ACCOUNTS_PASSWORD;
if (!password || password.length < 12 || password.length > 256) {
  throw new Error("Set SHOPCASH_TEST_ACCOUNTS_PASSWORD to a dedicated test password of 12–256 characters in Secrets.");
}
const accounts = [
  { email: "admin.test@shopcash.example", name: "Quản trị thử nghiệm", role: "admin" },
  { email: "customer.test@shopcash.example", name: "Khách hàng thử nghiệm", role: "shopper" },
  { email: "accountant.test@shopcash.example", name: "Kế toán thử nghiệm", role: "accountant" },
  { email: "business.test@shopcash.example", name: "Doanh nghiệp thử nghiệm", role: "seller" },
];
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
const scrypt = promisify(scryptCallback);
try {
  await client.connect();
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(hashtextextended('shopcash:test-accounts',0))");
  const existing = await client.query(
    "SELECT id FROM users WHERE LOWER(email)=ANY($1::text[])",
    [accounts.map(account => account.email)],
  );
  if (existing.rowCount) {
    throw new Error("A reserved test-account email already exists. No account or password was overwritten.");
  }
  for (const account of accounts) {
    const salt = randomBytes(16).toString("hex");
    const key = await scrypt(password, salt, 64);
    const hash = `scrypt:${salt}:${key.toString("hex")}`;
    const { rows } = await client.query(`
      INSERT INTO users (email, password_hash, name, role, referral_code)
      VALUES ($1,$2,$3,$4,$5) RETURNING id`,
    [account.email, hash, account.name, account.role, randomBytes(8).toString("hex").toUpperCase()]);
    await client.query("INSERT INTO wallets (user_id) VALUES ($1)", [rows[0].id]);
    if (account.role === "seller") {
      await client.query("INSERT INTO seller_funds (seller_id) VALUES ($1)", [rows[0].id]);
    }
  }
  await client.query("COMMIT");
  console.info("Created four development-only test accounts, with zero balances and no changes to existing accounts.");
  console.table(accounts.map(({ email, role }) => ({ email, role })));
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  // Never print DB parameter payloads, password material, or connection details.
  console.error(error instanceof Error && error.message.startsWith("A reserved")
    ? error.message : "Test-account creation failed. Transaction rolled back; no existing account was changed.");
  process.exitCode = 1;
} finally {
  await client.end();
}
