-- ShieldGig — Supabase Schema
-- Run this in the Supabase SQL Editor to create all tables

-- ============================================================
-- 1. Workers table (extends Supabase Auth)
-- ============================================================
CREATE TABLE IF NOT EXISTS workers (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  wallet_address TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE workers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Workers can read own row"
  ON workers FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Workers can update own row"
  ON workers FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "Workers can insert own row"
  ON workers FOR INSERT
  WITH CHECK (auth.uid() = id);

-- ============================================================
-- 2. Earnings table (seeded mock data)
-- ============================================================
CREATE TABLE IF NOT EXISTS earnings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id UUID NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  amount NUMERIC(10, 2) NOT NULL
);

ALTER TABLE earnings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Workers can read own earnings"
  ON earnings FOR SELECT
  USING (auth.uid() = worker_id);

-- ============================================================
-- 3. Policies table (AI-calculated premiums)
-- ============================================================
CREATE TABLE IF NOT EXISTS policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id UUID NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
  premium NUMERIC(10, 2) NOT NULL,
  basis TEXT NOT NULL DEFAULT 'daily',
  explanation TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE policies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Workers can read own policies"
  ON policies FOR SELECT
  USING (auth.uid() = worker_id);

CREATE POLICY "Workers can insert own policies"
  ON policies FOR INSERT
  WITH CHECK (auth.uid() = worker_id);

CREATE POLICY "Workers can update own policies"
  ON policies FOR UPDATE
  USING (auth.uid() = worker_id);

-- ============================================================
-- 4. Claims table
-- ============================================================
CREATE TABLE IF NOT EXISTS claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id UUID NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('accident', 'breakdown', 'extreme_weather')),
  claim_date DATE NOT NULL,
  location TEXT,
  description TEXT,
  photo_url TEXT,
  photo_hash TEXT,
  stage1_result JSONB,
  stage2_result JSONB,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'analyzing', 'verified', 'pending_review', 'rejected', 'paid')),
  ai_reason TEXT,
  tx_hash TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE claims ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Workers can read own claims"
  ON claims FOR SELECT
  USING (auth.uid() = worker_id);

CREATE POLICY "Workers can insert own claims"
  ON claims FOR INSERT
  WITH CHECK (auth.uid() = worker_id);

CREATE POLICY "Workers can update own claims"
  ON claims FOR UPDATE
  USING (auth.uid() = worker_id);

-- ============================================================
-- 5. Enable Realtime for claims (live status updates)
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE claims;
