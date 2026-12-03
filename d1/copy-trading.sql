-- SPARTA copy trading (Cloudflare D1)
-- Apply: npx wrangler d1 execute sparta-db --remote --file d1/copy-trading.sql
-- Every statement is idempotent, so the file can be re-applied safely.

-- Every order placed under a handle, so followers can see a trader's record and copies can reference it.
CREATE TABLE IF NOT EXISTS trader_orders (
  order_id TEXT PRIMARY KEY,
  trader_handle TEXT NOT NULL,
  market_id TEXT NOT NULL,
  market_question TEXT NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('buy', 'sell')),
  outcome TEXT NOT NULL CHECK (outcome IN ('yes', 'no')),
  amount_usd REAL NOT NULL,
  price REAL NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS copy_follows (
  id TEXT PRIMARY KEY,
  follower_handle TEXT NOT NULL,
  leader_handle TEXT NOT NULL,
  per_trade_usd REAL NOT NULL,
  budget_usd REAL NOT NULL,
  max_price REAL NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'paused', 'stopped')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (follower_handle, leader_handle)
);

-- Spend is the sum of filled rows, never a stored counter, so two leader fills racing for the
-- last of a budget cannot both pass: the guarded INSERT reads the sum in the same statement.
CREATE TABLE IF NOT EXISTS copy_fills (
  id TEXT PRIMARY KEY,
  follow_id TEXT NOT NULL REFERENCES copy_follows(id),
  leader_order_id TEXT NOT NULL REFERENCES trader_orders(order_id),
  follower_handle TEXT NOT NULL,
  leader_handle TEXT NOT NULL,
  market_id TEXT NOT NULL,
  market_question TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('yes', 'no')),
  status TEXT NOT NULL CHECK (status IN ('filled', 'skipped')),
  amount_usd REAL NOT NULL,
  shares REAL NOT NULL,
  price REAL NOT NULL,
  reason TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (follow_id, leader_order_id)
);

CREATE INDEX IF NOT EXISTS idx_trader_orders_handle ON trader_orders(trader_handle, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_copy_follows_leader ON copy_follows(leader_handle, status);
CREATE INDEX IF NOT EXISTS idx_copy_follows_follower ON copy_follows(follower_handle, status);
CREATE INDEX IF NOT EXISTS idx_copy_fills_follow ON copy_fills(follow_id, status);
CREATE INDEX IF NOT EXISTS idx_copy_fills_follower ON copy_fills(follower_handle, created_at DESC);
