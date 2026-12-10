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
  side TEXT NOT NULL DEFAULT 'buy',
  order_type TEXT NOT NULL DEFAULT 'market',
  limit_price REAL,
  amount_usd REAL NOT NULL,
  shares REAL NOT NULL,
  avg_price REAL NOT NULL,
  creator_handle TEXT NOT NULL,
  creator_fee_usd REAL NOT NULL,
  wallet_address TEXT,
  mode TEXT NOT NULL DEFAULT 'solana-devnet',
  tx_signature TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sparta_tips (
  id TEXT PRIMARY KEY,
  to_handle TEXT NOT NULL,
  amount REAL NOT NULL,
  token TEXT NOT NULL,
  tx_signature TEXT,
  from_wallet TEXT,
  to_wallet TEXT,
  post_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sparta_follows (
  follower_handle TEXT NOT NULL,
  target_handle TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (follower_handle, target_handle)
);

CREATE TABLE IF NOT EXISTS sparta_newsletter (
  email TEXT PRIMARY KEY,
  source TEXT NOT NULL DEFAULT 'landing',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sparta_onboarding (
  id TEXT PRIMARY KEY,
  handle TEXT NOT NULL,
  avatar_id TEXT NOT NULL,
  favorite_sports TEXT NOT NULL,
  experience TEXT NOT NULL,
  platforms TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sparta_comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_handle TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sparta_comments_post_id ON sparta_comments(post_id);

CREATE TABLE IF NOT EXISTS sparta_profiles (
  handle TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '/avatars/av-1.jpg',
  favorite_clubs TEXT NOT NULL DEFAULT '[]',
  favorite_players TEXT NOT NULL DEFAULT '[]',
  favorite_sports TEXT NOT NULL DEFAULT '[]',
  referral_code TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);
