-- Additive development migration. Publishing manages the production schema
-- from the Drizzle definitions; do not execute this during production startup.
BEGIN;
CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash text PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE INDEX IF NOT EXISTS auth_sessions_user_idx ON auth_sessions(user_id);
CREATE INDEX IF NOT EXISTS auth_sessions_expiry_idx ON auth_sessions(expires_at);
CREATE TABLE IF NOT EXISTS auth_identities (
  id text PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider text NOT NULL,
  subject text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS auth_identity_subject_idx ON auth_identities(provider, subject);
CREATE UNIQUE INDEX IF NOT EXISTS auth_identity_user_provider_idx ON auth_identities(user_id, provider);
CREATE TABLE IF NOT EXISTS auth_oauth_states (
  state_hash text PRIMARY KEY,
  browser_hash text NOT NULL,
  verifier text NOT NULL,
  intent text NOT NULL,
  role text NOT NULL,
  referral_code text,
  user_id integer REFERENCES users(id) ON DELETE CASCADE,
  session_hash text,
  expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS auth_exchanges (
  code_hash text PRIMARY KEY,
  browser_hash text NOT NULL,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
COMMIT;
