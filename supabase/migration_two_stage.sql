-- ShieldGig — Two-Stage Verification Migration
-- Run this in the Supabase SQL Editor if your database already has
-- the claims table from the original schema.sql
--
-- This adds the new columns and expands the status constraint.
-- Safe to run multiple times (uses IF NOT EXISTS / exception handling).

-- 1. Add new columns (safe: ALTER TABLE ADD COLUMN IF NOT EXISTS)
ALTER TABLE claims ADD COLUMN IF NOT EXISTS photo_hash TEXT;
ALTER TABLE claims ADD COLUMN IF NOT EXISTS stage1_result JSONB;
ALTER TABLE claims ADD COLUMN IF NOT EXISTS stage2_result JSONB;

-- 2. Drop old status constraint and add expanded one
-- The constraint name may vary; we use a DO block to handle gracefully
DO $$
BEGIN
  -- Try dropping the existing check constraint
  ALTER TABLE claims DROP CONSTRAINT IF EXISTS claims_status_check;
EXCEPTION
  WHEN undefined_object THEN NULL;
END $$;

ALTER TABLE claims ADD CONSTRAINT claims_status_check
  CHECK (status IN ('pending', 'analyzing', 'verified', 'pending_review', 'rejected', 'paid'));

-- 3. Create a Supabase Storage bucket for claim photos (if using Supabase Storage)
-- NOTE: You must also create a storage bucket named "claim-photos" in the
-- Supabase Dashboard → Storage → New Bucket. Set it to public for read access.
-- Or run this (requires service_role):
-- INSERT INTO storage.buckets (id, name, public) VALUES ('claim-photos', 'claim-photos', true)
-- ON CONFLICT (id) DO NOTHING;
