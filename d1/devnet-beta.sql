-- SPARTA Devnet Beta Faucet (0.2 SOL + $1,000 Beta USDC per wallet) & User-Launched pm-AMM Pools
CREATE TABLE IF NOT EXISTS sparta_beta_faucet (
  wallet_address TEXT PRIMARY KEY,
  sol_dripped REAL NOT NULL DEFAULT 0.2,
  beta_usdc_balance REAL NOT NULL DEFAULT 1000,
  devnet_tx_sig TEXT,
  claimed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sparta_pmamm_markets (
  id TEXT PRIMARY KEY,
  source_market_id TEXT,
  sport TEXT NOT NULL,
  league TEXT NOT NULL,
  question TEXT NOT NULL,
  yes_price REAL NOT NULL DEFAULT 0.5,
  liquidity_usd REAL NOT NULL DEFAULT 5000,
  creator_handle TEXT NOT NULL,
  creator_wallet TEXT,
  program_id TEXT NOT NULL DEFAULT 'EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pmamm_markets_created ON sparta_pmamm_markets(created_at DESC);
