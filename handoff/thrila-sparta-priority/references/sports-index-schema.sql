-- SPARTA Sports Indexing, Media Carousels & News Schema (Cloudflare D1)

CREATE TABLE IF NOT EXISTS sports (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  display_order INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS leagues (
  id TEXT PRIMARY KEY,
  sport_id TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  season_label TEXT NOT NULL,
  accent_from TEXT NOT NULL,
  accent_to TEXT NOT NULL,
  oracle_feed TEXT NOT NULL,
  is_active INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS teams (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  league_id TEXT NOT NULL,
  color_1 TEXT NOT NULL,
  color_2 TEXT NOT NULL,
  color_3 TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS athletes (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  team_id TEXT,
  sport_id TEXT NOT NULL,
  position TEXT,
  headshot_url TEXT
);

CREATE TABLE IF NOT EXISTS fixtures (
  id TEXT PRIMARY KEY,
  provider_id TEXT UNIQUE,
  league_id TEXT NOT NULL,
  home_team_id TEXT NOT NULL,
  away_team_id TEXT NOT NULL,
  status TEXT NOT NULL, -- live | upcoming | final
  clock TEXT,
  home_score INTEGER,
  away_score INTEGER,
  kickoff_at TEXT NOT NULL,
  venue_name TEXT,
  stats_json TEXT,
  events_json TEXT,
  oracle_outcome TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS post_media (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  media_type TEXT NOT NULL, -- image | gif | carousel_item
  url TEXT NOT NULL,
  width INTEGER,
  height INTEGER,
  sort_order INTEGER DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sports_news (
  id TEXT PRIMARY KEY,
  sport_id TEXT NOT NULL,
  league_id TEXT,
  fixture_id TEXT,
  headline TEXT NOT NULL,
  summary TEXT NOT NULL,
  image_url TEXT,
  source_name TEXT NOT NULL,
  source_url TEXT NOT NULL,
  published_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_fixtures_league_status ON fixtures(league_id, status, kickoff_at);
CREATE INDEX IF NOT EXISTS idx_post_media_post ON post_media(post_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_sports_news_published ON sports_news(published_at DESC);
