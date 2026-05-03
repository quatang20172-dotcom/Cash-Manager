-- Migration: add source tracking to seller_shop_links
-- Creates the seller_link_source enum and adds source + qr_click_count columns

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'seller_link_source') THEN
    CREATE TYPE seller_link_source AS ENUM ('manual', 'bulk', 'qr');
  END IF;
END $$;

ALTER TABLE seller_shop_links
  ADD COLUMN IF NOT EXISTS source seller_link_source DEFAULT NULL;

ALTER TABLE seller_shop_links
  ADD COLUMN IF NOT EXISTS qr_click_count INTEGER NOT NULL DEFAULT 0;

-- Backfill existing rows: leave source NULL (unknown origin)
