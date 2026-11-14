-- ============================================================
-- FoundersHub — Daily Drip Cafe: 1-Month Website Maintenance Payment
-- Client  : DailyDripCafe (contact: Jitendra)
-- Project : DailyDripCafe – Website
-- Paid by : Savio
-- Amount  : ₹1,500 (1 month maintenance)
-- Date    : 2026-11-14
-- Safe to re-run (idempotent upsert on fixed id)
-- ============================================================

INSERT INTO financial_entries (
  id,
  client_id,
  project_id,
  invoice_id,
  service_name,
  entry_date,
  charged_amount,
  advance_amount,
  expense_amount,
  remarks,
  created_by,
  updated_at
)
VALUES (
  '33333333-0001-0001-0001-000000000018',
  '11111111-0001-0001-0001-000000000001',   -- DailyDripCafe
  '22222222-0001-0001-0001-000000000014',   -- DailyDripCafe – Website
  NULL,
  'Maintenance',
  '2026-11-14',
  1500,   -- charged_amount
  1500,   -- advance_amount (full payment received)
  0,      -- expense_amount
  'Daily Drip Cafe – 1 month website maintenance paid by Savio',
  NULL,
  now()
)
ON CONFLICT (id) DO UPDATE
SET client_id      = EXCLUDED.client_id,
    project_id     = EXCLUDED.project_id,
    service_name   = EXCLUDED.service_name,
    entry_date     = EXCLUDED.entry_date,
    charged_amount = EXCLUDED.charged_amount,
    advance_amount = EXCLUDED.advance_amount,
    expense_amount = EXCLUDED.expense_amount,
    remarks        = EXCLUDED.remarks,
    updated_at     = now();

-- balance_amount (charged - advance) and profit_amount (charged - expense)
-- are GENERATED columns, so they are intentionally not written here.

-- ─────────────────────────────────────────
-- Optional: renewal reminder for next month
-- ─────────────────────────────────────────
-- INSERT INTO follow_ups (project_id, title, description, due_date, assigned_to, is_done, type, client_name, client_email)
-- SELECT
--   '22222222-0001-0001-0001-000000000014',
--   'Daily Drip Cafe – Website Maintenance Renewal',
--   'Monthly website maintenance (₹1,500) paid by Savio on 2026-11-14. Collect next month.',
--   '2026-12-07',
--   (SELECT id FROM profiles WHERE is_active = true AND role IN ('founder','admin') LIMIT 1),
--   false,
--   'payment',
--   'DailyDripCafe',
--   'info@dailydripcafe.shop';

-- ─────────────────────────────────────────
-- DONE — Summary
-- ─────────────────────────────────────────
-- Entry     : 1 maintenance payment
-- Charged   : ₹1,500
-- Received  : ₹1,500 (advance)
-- Balance   : ₹0
-- Expense   : ₹0
-- Profit    : ₹1,500
-- ─────────────────────────────────────────
