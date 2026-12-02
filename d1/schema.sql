-- SPARTA Cloudflare D1 Schema
CREATE TABLE IF NOT EXISTS sparta_posts (
  id TEXT PRIMARY KEY,
  author_handle TEXT NOT NULL,
  author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  tagged_markets TEXT NOT NULL,
  likes INTEGER DEFAULT 1,
  reposts INTEGER DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sparta_orders (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT UNIQUE,
  market_id TEXT NOT NULL,
  outcome TEXT NOT NULL,
  amount_usd REAL NOT NULL,
  shares REAL NOT NULL,
  avg_price REAL NOT NULL,
  creator_handle TEXT NOT NULL,
  creator_fee_usd REAL NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sparta_tips (
  id TEXT PRIMARY KEY,
  to_handle TEXT NOT NULL,
  amount REAL NOT NULL,
  token TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sparta_follows (
  follower_handle TEXT NOT NULL,
  target_handle TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (follower_handle, target_handle)
);
