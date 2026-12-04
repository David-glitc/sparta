-- SPARTA MCP 2-Step Limit Order Intents (Explicit Approval Required)
CREATE TABLE IF NOT EXISTS sparta_order_intents (
  id TEXT PRIMARY KEY,
  approval_token TEXT NOT NULL,
  wallet_address TEXT NOT NULL,
  market_id TEXT NOT NULL,
  market_question TEXT NOT NULL,
  side TEXT NOT NULL,
  outcome TEXT NOT NULL,
  limit_price REAL NOT NULL,
  amount_usd REAL NOT NULL,
  max_shares REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING_APPROVAL',
  agent_name TEXT,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  resolved_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_order_intents_wallet ON sparta_order_intents(wallet_address);
CREATE INDEX IF NOT EXISTS idx_order_intents_status ON sparta_order_intents(status);
