import { readFile } from "node:fs/promises";
import pg from "pg";

if (process.env.NODE_ENV === "production" || process.env.REPLIT_DEPLOYMENT === "1") {
  throw new Error("Development migration only. Publishing manages production schema changes.");
}
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
try {
  await client.connect();
  const sql = await readFile(new URL("../migrations/003_auth_sessions.sql", import.meta.url), "utf8");
  await client.query(sql);
} finally {
  await client.end();
}
