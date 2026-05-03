-- Migration: Add 'scheduled' to campaign_status enum and make start_date nullable
-- Applied: 2026-05-03

-- Step 1: Add 'scheduled' value to the enum (safe to run multiple times with DO block)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum
    WHERE enumtypid = 'campaign_status'::regtype
      AND enumlabel = 'scheduled'
  ) THEN
    ALTER TYPE campaign_status ADD VALUE 'scheduled';
  END IF;
END$$;

-- Step 2: Make start_date nullable (campaigns without explicit startDate start immediately)
ALTER TABLE campaigns ALTER COLUMN start_date DROP NOT NULL;
