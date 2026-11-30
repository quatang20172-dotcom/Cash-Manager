import { readFile } from "node:fs/promises";
import pg from "pg";

if (process.env.NODE_ENV === "production" || process.env.REPLIT_DEPLOYMENT === "1") {
  throw new Error("Development migration only. Publishing manages production schema changes.");
}
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
try {
  await client.connect();
  await client.query(await readFile(new URL("../migrations/004_accounting_requests.sql", import.meta.url), "utf8"));
  console.info("Accounting role and request schema are ready.");
} finally {
  await client.end();
}
