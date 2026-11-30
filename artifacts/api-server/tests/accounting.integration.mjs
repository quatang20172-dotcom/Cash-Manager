import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import pg from "pg";

// Only the four newly provisioned development accounts are used. Credentials
// are read at runtime, never logged, stored in source, or included in failures.
const origin = "http://localhost:80";
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const sessions = new Map();
const createdRequests = [];
async function request(path, token, method = "GET", body) {
  const response = await fetch(`${origin}${path}`, {
    method, redirect: "manual",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => null);
  return { status: response.status, data, headers: response.headers };
}
const fingerprints = async () => (await pool.query(`
  SELECT
    (SELECT md5(COALESCE(string_agg(row_to_json(w)::text,',' ORDER BY user_id),'')) FROM wallets w) AS wallets,
    (SELECT md5(COALESCE(string_agg(row_to_json(t)::text,',' ORDER BY id),'')) FROM transactions t) AS transactions,
    (SELECT md5(COALESCE(string_agg(row_to_json(w)::text,',' ORDER BY id),'')) FROM withdrawals w) AS withdrawals
`)).rows[0];

test("four real roles, accountant proposals, admin-only decisions and unchanged money", async (t) => {
  if (process.env.NODE_ENV === "production" || process.env.REPLIT_DEPLOYMENT === "1") {
    throw new Error("Development-only checks.");
  }
  if (!process.env.SHOPCASH_TEST_ACCOUNTS_PASSWORD) throw new Error("Test password secret is missing.");
  let adminId;
  let accountantId;
  let twoFaChanged = false;
  try {
    await t.test("all four accounts authenticate with distinct roles", async () => {
      for (const [prefix, role] of [["admin", "admin"], ["customer", "shopper"], ["accountant", "accountant"], ["business", "seller"]]) {
        const result = await request("/api/auth/login", null, "POST", {
          email: `${prefix}.test@shopcash.example`,
          password: process.env.SHOPCASH_TEST_ACCOUNTS_PASSWORD,
        });
        assert.equal(result.status, 200);
        assert.equal(result.data?.user?.role, role);
        const me = await request("/api/auth/me", result.data.token);
        assert.equal(me.status, 200);
        assert.equal(me.data.role, role);
        sessions.set(role, result.data.token);
        if (role === "admin") adminId = result.data.user.id;
        if (role === "accountant") accountantId = result.data.user.id;
      }
    });
    assert.equal(sessions.size, 4);
    const admin = sessions.get("admin");
    const accountant = sessions.get("accountant");
    const before = await fingerprints();
    await t.test("unauthenticated and non-finance roles cannot access finance data", async () => {
      for (const path of ["/summary", "/reports", "/requests"]) {
        assert.equal((await request(`/api/accounting${path}`)).status, 401);
        for (const role of ["shopper", "seller"]) {
          assert.equal((await request(`/api/accounting${path}`, sessions.get(role))).status, 403);
        }
      }
      assert.equal((await request("/api/admin/me", accountant)).status, 403);
      assert.equal((await request("/api/seller/dashboard", accountant)).status, 403);
      assert.equal((await request("/api/admin/me", admin)).status, 200);
      assert.equal((await request("/api/seller/dashboard", sessions.get("seller"))).status, 200);
    });
    await t.test("accountants read actual summaries and paginated reports", async () => {
      const summary = await request("/api/accounting/summary", accountant);
      assert.equal(summary.status, 200);
      assert.equal(summary.headers.get("cache-control"), "no-store");
      assert.ok(Number.isFinite(summary.data.cashbackTotal));
      const reports = await request("/api/accounting/reports?page=1&limit=2", accountant);
      assert.equal(reports.status, 200);
      assert.ok(reports.data.items.length <= 2);
      assert.equal(reports.data.limit, 2);
      assert.equal((await request("/api/accounting/reports?page=1.5", accountant)).status, 400);
      assert.equal((await request("/api/accounting/reports?limit=1000", accountant)).status, 400);
    });
    const title = `Kiểm thử phân quyền ${randomBytes(5).toString("hex")}`;
    const proposal = { title, description: "Đề nghị đối soát thử nghiệm, không thực hiện giao dịch.", amount: 125000 };
    await t.test("submission derives ownership and rejects forged approval fields", async () => {
      assert.equal((await request("/api/accounting/requests", accountant, "POST", { ...proposal, status: "approved", createdBy: adminId })).status, 400);
      assert.equal((await request("/api/accounting/requests", accountant, "POST", { ...proposal, title: "   " })).status, 400);
      assert.equal((await request("/api/accounting/requests", accountant, "POST", { ...proposal, amount: -1 })).status, 400);
      for (const token of [admin, sessions.get("shopper"), sessions.get("seller")]) {
        assert.equal((await request("/api/accounting/requests", token, "POST", proposal)).status, 403);
      }
      for (const amount of [proposal.amount, null]) {
        const created = await request("/api/accounting/requests", accountant, "POST", { ...proposal, amount });
        assert.equal(created.status, 201);
        assert.equal(created.data.status, "pending");
        assert.equal(created.data.createdBy, accountantId);
        assert.equal(created.data.amount, amount);
        createdRequests.push(created.data.id);
      }
      const mine = await request("/api/accounting/requests", accountant);
      assert.equal(mine.status, 200);
      assert.ok(mine.data.items.every(row => row.createdBy === accountantId));
      assert.ok(mine.data.items.some(row => row.id === createdRequests[0]));
      const inbox = await request("/api/accounting/requests", admin);
      assert.ok(inbox.data.items.some(row => row.id === createdRequests[0]));
    });
    await t.test("accountants cannot review, approve withdrawals, reassign roles or configure payouts", async () => {
      const id = createdRequests[0];
      assert.equal((await request(`/api/accounting/requests/${id}/review`, accountant, "POST", { decision: "approved", note: "Không được phép" })).status, 403);
      assert.equal((await request("/api/admin/payout/bulk-approve", accountant, "POST", { ids: [1] })).status, 403);
      assert.equal((await request("/api/admin/payout/auto-settings", accountant, "PUT", { enabled: true })).status, 403);
      assert.equal((await request(`/api/admin/users/${accountantId}`, accountant, "PATCH", { role: "admin" })).status, 403);
      assert.equal((await request(`/api/admin/users/${accountantId}/role`, accountant, "PATCH", { role: "admin" })).status, 403);
      assert.equal((await request(`/api/accounting/requests/${id}/review`, sessions.get("seller"), "POST", { decision: "approved", note: "Không được phép" })).status, 403);
    });
    await t.test("an enabled 2FA guard cannot be bypassed on either role-update path or proposal review", async () => {
      const current = await pool.query("SELECT two_fa_enabled FROM users WHERE id=$1", [adminId]);
      assert.equal(current.rows[0].two_fa_enabled, false);
      await pool.query("UPDATE users SET two_fa_enabled=true WHERE id=$1", [adminId]);
      twoFaChanged = true;
      const guarded = [
        [`/api/accounting/requests/${createdRequests[0]}/review`, "POST", { decision: "approved", note: "Cần xác thực 2FA" }],
        [`/api/admin/users/${accountantId}`, "PATCH", { role: "admin" }],
        [`/api/admin/users/${accountantId}/role`, "PATCH", { role: "admin" }],
      ];
      for (const [path, method, body] of guarded) {
        const result = await request(path, admin, method, body);
        assert.equal(result.status, 401);
        assert.equal(result.data.code, "TWO_FA_REQUIRED");
      }
      await pool.query("UPDATE users SET two_fa_enabled=false WHERE id=$1", [adminId]);
      twoFaChanged = false;
    });
    await t.test("admin approves/rejects once, and accountant sees the persisted decision", async () => {
      for (const [index, decision] of ["approved", "rejected"].entries()) {
        const id = createdRequests[index];
        const result = await request(`/api/accounting/requests/${id}/review`, admin, "POST", { decision, note: "Quyết định thử nghiệm, không chuyển tiền." });
        assert.equal(result.status, 200);
        assert.equal(result.data.status, decision);
        assert.equal(result.data.reviewedBy, adminId);
        assert.ok(result.data.reviewedAt);
        assert.equal((await request(`/api/accounting/requests/${id}/review`, admin, "POST", { decision, note: "Không được duyệt lần hai" })).status, 409);
      }
      assert.equal((await request("/api/accounting/requests/999999999/review", admin, "POST", { decision: "approved", note: "Không tồn tại" })).status, 404);
      const mine = await request("/api/accounting/requests", accountant);
      assert.equal(mine.data.items.find(row => row.id === createdRequests[0]).status, "approved");
      assert.equal(mine.data.items.find(row => row.id === createdRequests[1]).status, "rejected");
      assert.deepEqual(await fingerprints(), before);
      const roles = await pool.query("SELECT role FROM users WHERE id=$1", [accountantId]);
      assert.equal(roles.rows[0].role, "accountant");
    });
  } finally {
    if (twoFaChanged) await pool.query("UPDATE users SET two_fa_enabled=false WHERE id=$1", [adminId]);
    // Delete only fixtures whose server-returned IDs were created by this run.
    if (createdRequests.length) await pool.query("DELETE FROM accounting_requests WHERE id=ANY($1::integer[]) AND created_by=$2", [createdRequests, accountantId]);
    for (const token of sessions.values()) await request("/api/auth/logout", token, "POST");
    await pool.end();
  }
});
