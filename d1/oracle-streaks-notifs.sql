-- SPARTA Oracle Adapters, Live Notifications, and Streaks & Points
ALTER TABLE sparta_pmamm_markets ADD COLUMN oracle_adapter TEXT NOT NULL DEFAULT 'ESPN Official Box Score';
ALTER TABLE sparta_pmamm_markets ADD COLUMN close_at TEXT;

CREATE TABLE IF NOT EXISTS sparta_notifications (
  id TEXT PRIMARY KEY,
  wallet_address TEXT NOT NULL,
  handle TEXT,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  href TEXT,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sparta_notifs_wallet ON sparta_notifications(wallet_address, created_at DESC);

CREATE TABLE IF NOT EXISTS sparta_streaks (
  wallet_address TEXT PRIMARY KEY,
  handle TEXT,
  current_streak INTEGER NOT NULL DEFAULT 1,
  longest_streak INTEGER NOT NULL DEFAULT 1,
  points INTEGER NOT NULL DEFAULT 50,
  trades_count INTEGER NOT NULL DEFAULT 0,
  markets_launched INTEGER NOT NULL DEFAULT 0,
  last_active_date TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
