import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, createHash } from "node:crypto";
import pg from "pg";

// Development-only integration checks against the managed preview proxy.
// All accounts created here have unpredictable addresses and are cleaned up.
const origin = process.env.AUTH_TEST_ORIGIN ?? "http://localhost:80";
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const createdIds = [];
const password = `Test!${randomBytes(16).toString("hex")}`;
async function request(path, { token, method = "GET", body, headers = {} } = {}) {
  const res = await fetch(`${origin}${path}`, {
    method, redirect: "manual",
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data;
  try { data = await res.json(); } catch { data = null; }
  return { res, data };
}

test("server sessions, preserved legacy passwords, roles, logout and unconfigured providers", async (t) => {
  if (process.env.NODE_ENV === "production" || process.env.REPLIT_DEPLOYMENT === "1") {
    throw new Error("Run these checks in development only.");
  }
  try {
    const config = await request("/api/auth/providers");
    assert.equal(config.res.status, 200);
    assert.equal(config.res.headers.get("cache-control"), "no-store");
    assert.ok(!JSON.stringify(config.data).includes("private_key"));

    for (const role of ["shopper", "seller"]) {
      await t.test(`register ${role}, provision wallet, preserve identity, deny forged and revoked tokens`, async () => {
        const suffix = randomBytes(12).toString("hex");
        const email = `auth-regression-${suffix}@example.invalid`;
        const registration = await request("/api/auth/register", {
          method: "POST", body: { email, password, name: "Auth regression", role },
        });
        assert.equal(registration.res.status, 201, registration.data?.message);
        const id = registration.data.user.id;
        createdIds.push(id);
        const token = registration.data.token;
        assert.match(token, /^scm_[A-Za-z0-9_-]{43}$/);
        assert.equal(registration.data.user.role, role);
        assert.equal(registration.data.user.passwordHash, undefined);
        assert.match(registration.res.headers.get("set-cookie"), /HttpOnly/i);
        const { rows: wallets } = await pool.query("SELECT user_id FROM wallets WHERE user_id=$1", [id]);
        assert.equal(wallets.length, 1);
        if (role === "seller") {
          const funds = await pool.query("SELECT seller_id FROM seller_funds WHERE seller_id=$1", [id]);
          assert.equal(funds.rows.length, 1);
        }
        const sessionRow = await pool.query("SELECT token_hash FROM auth_sessions WHERE user_id=$1", [id]);
        assert.equal(sessionRow.rows[0].token_hash, createHash("sha256").update(token).digest("hex"));
        assert.notEqual(sessionRow.rows[0].token_hash, token);
        assert.equal((await request("/api/auth/me", { token })).data.id, id);
        assert.equal((await request("/api/admin/me", { token })).res.status, 403);
        assert.equal((await request("/api/wallet", { token })).res.status, 200);
        assert.equal((await request("/api/auth/me", { token: Buffer.from(`${id}:forged`).toString("base64") })).res.status, 401);
        assert.equal((await request("/api/wallet", { token: "otp_invalid" })).res.status, 401);
        const unauthorizedLink = await request("/api/auth/firebase", { method: "POST", body: { idToken: "invalid", intent: "link", role: "admin" } });
        assert.equal(unauthorizedLink.res.status, 400);
        const duplicate = await request("/api/auth/register", {
          method: "POST", body: { email: email.toUpperCase(), password, name: "Duplicate", role },
        });
        assert.equal(duplicate.res.status, 409);
        const login = await request("/api/auth/login", { method: "POST", body: { email, password } });
        assert.equal(login.res.status, 200);
        assert.equal(login.data.user.id, id);
        assert.notEqual(login.data.token, token);
        await request("/api/auth/logout", { token, method: "POST" });
        assert.equal((await request("/api/auth/me", { token })).res.status, 401);
        assert.equal((await request("/api/auth/me", { token: login.data.token })).res.status, 200);
        await pool.query("UPDATE auth_sessions SET expires_at=NOW()-INTERVAL '1 second' WHERE token_hash=$1", [createHash("sha256").update(login.data.token).digest("hex")]);
        assert.equal((await request("/api/auth/me", { token: login.data.token })).res.status, 401);

        // A real old password hash must still work, upgrading in place without
        // changing account ID, wallet, referrals or admin permissions.
        if (role === "shopper") {
          const legacyHash = createHash("sha256").update(password + "scm-secret").digest("hex");
          await pool.query("UPDATE users SET password_hash=$1, role='admin' WHERE id=$2", [legacyHash, id]);
          const oldLogin = await request("/api/auth/login", { method: "POST", body: { email, password } });
          assert.equal(oldLogin.res.status, 200);
          assert.equal(oldLogin.data.user.id, id);
          assert.equal(oldLogin.data.user.role, "admin");
          assert.equal((await request("/api/admin/me", { token: oldLogin.data.token })).res.status, 200);
          const stored = await pool.query("SELECT password_hash FROM users WHERE id=$1", [id]);
          assert.match(stored.rows[0].password_hash, /^scrypt:/);
        }
      });
    }
    await t.test("deny role escalation and cross-site login, never pretend to send OTP", async () => {
      const escalation = await request("/api/auth/register", {
        method: "POST", body: { email: `admin-${randomBytes(8).toString("hex")}@example.invalid`, password, name: "Invalid admin", role: "admin" },
      });
      assert.equal(escalation.res.status, 400);
      const crossSite = await request("/api/auth/login", {
        method: "POST", body: { email: "test@example.invalid", password }, headers: { Origin: "https://attacker.invalid" },
      });
      assert.equal(crossSite.res.status, 403);
      for (const action of ["request", "verify"]) {
        const otp = await request(`/api/otp/${action}`, { method: "POST", body: { phone: "0912345678", code: "123456" } });
        assert.equal(otp.res.status, 503);
        assert.equal(otp.data._devCode, undefined);
      }
      if (!config.data.google.enabled && !config.data.facebook.enabled && !config.data.phone.enabled) {
        const firebase = await request("/api/auth/firebase", { method: "POST", body: { idToken: "invalid", intent: "login" } });
        assert.equal(firebase.res.status, 503);
        assert.equal(firebase.data.code, "PROVIDER_NOT_CONFIGURED");
      }
      if (!config.data.zalo.enabled) {
        assert.equal((await request("/api/auth/zalo/start")).res.status, 503);
        const callback = await request("/api/auth/zalo/callback?state=invalid&code=invalid");
        assert.equal(callback.res.status, 302);
        assert.match(callback.res.headers.get("location"), /auth_error=PROVIDER_NOT_CONFIGURED/);
      }
    });
  } finally {
    // Remove only accounts generated above and their empty fixture wallets.
    for (const id of createdIds) {
      await pool.query("DELETE FROM seller_funds WHERE seller_id=$1", [id]);
      await pool.query("DELETE FROM wallets WHERE user_id=$1", [id]);
      await pool.query("DELETE FROM users WHERE id=$1", [id]);
    }
    await pool.end();
  }
});
