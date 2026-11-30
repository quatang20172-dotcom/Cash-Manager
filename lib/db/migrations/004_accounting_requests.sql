-- Additive only: no existing account, wallet, or transaction is changed.
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'accountant';

CREATE TABLE IF NOT EXISTS accounting_requests (
  id serial PRIMARY KEY,
  created_by integer NOT NULL REFERENCES users(id),
  title text NOT NULL,
  description text NOT NULL,
  amount numeric(15,2),
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by integer REFERENCES users(id),
  review_note text,
  CONSTRAINT accounting_requests_status_check CHECK (status IN ('pending','approved','rejected')),
  CONSTRAINT accounting_requests_amount_check CHECK (amount IS NULL OR amount > 0),
  CONSTRAINT accounting_requests_review_check CHECK (
    (status = 'pending' AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_note IS NULL)
    OR (status <> 'pending' AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL
        AND review_note IS NOT NULL AND reviewed_by <> created_by)
  )
);
CREATE INDEX IF NOT EXISTS accounting_requests_creator_idx ON accounting_requests(created_by, created_at);
CREATE INDEX IF NOT EXISTS accounting_requests_status_idx ON accounting_requests(status, created_at);
