-- SPARTA sports index (Cloudflare D1)
-- Apply: npx wrangler d1 execute sparta-db --remote --file d1/sports-index.sql
-- Every statement is idempotent, so the file can be re-applied safely.

CREATE TABLE IF NOT EXISTS sports (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS leagues (
  id TEXT PRIMARY KEY,
  sport_id TEXT NOT NULL REFERENCES sports(id),
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  provider_path TEXT,
  accent TEXT NOT NULL,
  official_source_name TEXT NOT NULL,
  official_source_url TEXT NOT NULL,
  dispute_window_secs INTEGER NOT NULL DEFAULT 7200,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS seasons (
  id TEXT PRIMARY KEY,
  league_id TEXT NOT NULL REFERENCES leagues(id),
  year INTEGER NOT NULL,
  label TEXT NOT NULL,
  starts_at TEXT,
  ends_at TEXT,
  is_current INTEGER NOT NULL DEFAULT 0,
  logo_url TEXT,
  standings_json TEXT,
  standings_updated_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS teams (
  id TEXT PRIMARY KEY,
  sport_id TEXT NOT NULL REFERENCES sports(id),
  provider_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  color_1 TEXT NOT NULL,
  color_2 TEXT NOT NULL,
  color_3 TEXT NOT NULL,
  logo_url TEXT,
  content_hash TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- A club plays in several competitions at once (Arsenal: Premier League and Champions League).
CREATE TABLE IF NOT EXISTS team_leagues (
  team_id TEXT NOT NULL REFERENCES teams(id),
  league_id TEXT NOT NULL REFERENCES leagues(id),
  PRIMARY KEY (team_id, league_id)
);

CREATE TABLE IF NOT EXISTS athletes (
  id TEXT PRIMARY KEY,
  sport_id TEXT NOT NULL REFERENCES sports(id),
  provider_id TEXT NOT NULL,
  team_id TEXT REFERENCES teams(id),
  full_name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  position TEXT,
  jersey TEXT,
  country TEXT,
  headshot_url TEXT,
  content_hash TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- home_team_id/away_team_id are set for team-vs-team fixtures. Individual and field sports
-- (tennis, UFC, F1, golf) keep their competitors only in competitors_json.
CREATE TABLE IF NOT EXISTS fixtures (
  id TEXT PRIMARY KEY,
  provider_id TEXT NOT NULL,
  sport_id TEXT NOT NULL REFERENCES sports(id),
  league_id TEXT NOT NULL REFERENCES leagues(id),
  season_id TEXT REFERENCES seasons(id),
  name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('live', 'upcoming', 'final', 'postponed')),
  clock TEXT,
  period INTEGER,
  kickoff_at TEXT NOT NULL,
  venue_name TEXT,
  venue_city TEXT,
  home_team_id TEXT REFERENCES teams(id),
  away_team_id TEXT REFERENCES teams(id),
  home_score TEXT,
  away_score TEXT,
  competitors_json TEXT NOT NULL,
  stats_json TEXT,
  events_json TEXT,
  content_hash TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS oracle_verifiers (
  fixture_id TEXT PRIMARY KEY REFERENCES fixtures(id),
  official_source_name TEXT NOT NULL,
  official_source_url TEXT NOT NULL,
  chainlink_feed_id TEXT,
  dispute_window_secs INTEGER NOT NULL,
  settlement_status TEXT NOT NULL CHECK (settlement_status IN ('open', 'resulted', 'settled', 'void')),
  outcome TEXT,
  result_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ingest_state (
  league_id TEXT PRIMARY KEY REFERENCES leagues(id),
  last_run_at TEXT,
  last_ok_at TEXT,
  last_error TEXT,
  fixtures_seen INTEGER NOT NULL DEFAULT 0,
  wide_window_at TEXT,
  standings_at TEXT,
  teams_at TEXT,
  roster_cursor INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_leagues_sport ON leagues(sport_id, display_order);
CREATE INDEX IF NOT EXISTS idx_seasons_league_current ON seasons(league_id, is_current);
CREATE INDEX IF NOT EXISTS idx_teams_name ON teams(name, id);
CREATE INDEX IF NOT EXISTS idx_team_leagues_league ON team_leagues(league_id, team_id);
CREATE INDEX IF NOT EXISTS idx_athletes_team ON athletes(team_id, full_name, id);
CREATE INDEX IF NOT EXISTS idx_athletes_sport_name ON athletes(sport_id, full_name, id);
CREATE INDEX IF NOT EXISTS idx_fixtures_kickoff ON fixtures(kickoff_at, id);
CREATE INDEX IF NOT EXISTS idx_fixtures_league_kickoff ON fixtures(league_id, kickoff_at, id);
CREATE INDEX IF NOT EXISTS idx_fixtures_sport_kickoff ON fixtures(sport_id, kickoff_at, id);
CREATE INDEX IF NOT EXISTS idx_fixtures_status_kickoff ON fixtures(status, kickoff_at, id);
CREATE INDEX IF NOT EXISTS idx_fixtures_home ON fixtures(home_team_id, kickoff_at, id);
CREATE INDEX IF NOT EXISTS idx_fixtures_away ON fixtures(away_team_id, kickoff_at, id);
