-- ShieldGig — Seed Data
-- Run this AFTER schema.sql and AFTER creating test users in Supabase Auth
--
-- INSTRUCTIONS:
-- 1. Create 2 test users in the Supabase Auth dashboard (or via email signup)
-- 2. Copy their UUIDs and replace the placeholders below
-- 3. Run this SQL in the Supabase SQL Editor

-- Replace these with your actual Supabase Auth user UUIDs
-- Worker 1: Steady earner (consistent ₹800-1100/day)
-- Worker 2: Volatile earner (wild swings ₹200-1200/day with dips)

DO $$
DECLARE
  w1_id UUID := '5006f14b-b853-4cfb-ae96-bd7b8e67801a'; -- REPLACE with real user UUID
  w2_id UUID := '5bae3ad6-9391-4661-9f35-d0c3fe8eee37'; -- REPLACE with real user UUID
BEGIN

-- ============================================================
-- Insert workers
-- ============================================================
INSERT INTO workers (id, email, wallet_address) VALUES
  (w1_id, 'worker1@shieldgig.demo', NULL),
  (w2_id, 'worker2@shieldgig.demo', NULL)
ON CONFLICT (id) DO NOTHING;

-- ============================================================
-- Worker 1: Steady earner — last 30 days
-- Consistent daily earnings ₹800-1100, small variance
-- Expected premium: moderate, stable
-- ============================================================
INSERT INTO earnings (worker_id, date, amount) VALUES
  (w1_id, CURRENT_DATE - 30, 950.00),
  (w1_id, CURRENT_DATE - 29, 1020.00),
  (w1_id, CURRENT_DATE - 28, 880.00),
  (w1_id, CURRENT_DATE - 27, 910.00),
  (w1_id, CURRENT_DATE - 26, 1050.00),
  (w1_id, CURRENT_DATE - 25, 970.00),
  (w1_id, CURRENT_DATE - 24, 890.00),
  (w1_id, CURRENT_DATE - 23, 1010.00),
  (w1_id, CURRENT_DATE - 22, 940.00),
  (w1_id, CURRENT_DATE - 21, 980.00),
  (w1_id, CURRENT_DATE - 20, 1030.00),
  (w1_id, CURRENT_DATE - 19, 860.00),
  (w1_id, CURRENT_DATE - 18, 920.00),
  (w1_id, CURRENT_DATE - 17, 1000.00),
  (w1_id, CURRENT_DATE - 16, 950.00),
  (w1_id, CURRENT_DATE - 15, 1080.00),
  (w1_id, CURRENT_DATE - 14, 900.00),
  (w1_id, CURRENT_DATE - 13, 870.00),
  (w1_id, CURRENT_DATE - 12, 960.00),
  (w1_id, CURRENT_DATE - 11, 1020.00),
  (w1_id, CURRENT_DATE - 10, 980.00),
  (w1_id, CURRENT_DATE - 9,  910.00),
  (w1_id, CURRENT_DATE - 8,  1050.00),
  (w1_id, CURRENT_DATE - 7,  940.00),
  (w1_id, CURRENT_DATE - 6,  890.00),
  (w1_id, CURRENT_DATE - 5,  1000.00),
  (w1_id, CURRENT_DATE - 4,  970.00),
  (w1_id, CURRENT_DATE - 3,  920.00),
  (w1_id, CURRENT_DATE - 2,  1010.00),
  (w1_id, CURRENT_DATE - 1,  960.00);

-- ============================================================
-- Worker 2: Volatile earner — last 30 days
-- Wild swings with several income dips (simulates real gig volatility)
-- Expected premium: lower (AI should recognize hardship)
-- ============================================================
INSERT INTO earnings (worker_id, date, amount) VALUES
  (w2_id, CURRENT_DATE - 30, 750.00),
  (w2_id, CURRENT_DATE - 29, 1150.00),
  (w2_id, CURRENT_DATE - 28, 320.00),
  (w2_id, CURRENT_DATE - 27, 480.00),
  (w2_id, CURRENT_DATE - 26, 1200.00),
  (w2_id, CURRENT_DATE - 25, 200.00),
  (w2_id, CURRENT_DATE - 24, 650.00),
  (w2_id, CURRENT_DATE - 23, 1100.00),
  (w2_id, CURRENT_DATE - 22, 380.00),
  (w2_id, CURRENT_DATE - 21, 900.00),
  (w2_id, CURRENT_DATE - 20, 250.00),
  (w2_id, CURRENT_DATE - 19, 1050.00),
  (w2_id, CURRENT_DATE - 18, 420.00),
  (w2_id, CURRENT_DATE - 17, 580.00),
  (w2_id, CURRENT_DATE - 16, 1180.00),
  (w2_id, CURRENT_DATE - 15, 300.00),
  (w2_id, CURRENT_DATE - 14, 870.00),
  (w2_id, CURRENT_DATE - 13, 450.00),
  (w2_id, CURRENT_DATE - 12, 1100.00),
  (w2_id, CURRENT_DATE - 11, 280.00),
  (w2_id, CURRENT_DATE - 10, 950.00),
  (w2_id, CURRENT_DATE - 9,  350.00),
  (w2_id, CURRENT_DATE - 8,  780.00),
  (w2_id, CURRENT_DATE - 7,  1050.00),
  (w2_id, CURRENT_DATE - 6,  220.00),
  (w2_id, CURRENT_DATE - 5,  600.00),
  (w2_id, CURRENT_DATE - 4,  400.00),
  (w2_id, CURRENT_DATE - 3,  1150.00),
  (w2_id, CURRENT_DATE - 2,  310.00),
  (w2_id, CURRENT_DATE - 1,  520.00);

END $$;
