-- Per-user scoped MCP Agent API Keys (SHA-256 hashed at rest; raw secret never persisted)
CREATE TABLE IF NOT EXISTS sparta_mcp_keys (
  id TEXT PRIMARY KEY,
  wallet_address TEXT NOT NULL,
  handle TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT 'Personal AI Agent',
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  scopes TEXT NOT NULL DEFAULT 'read,stage_orders,approve_orders',
  created_at TEXT NOT NULL,
  last_used_at TEXT,
  revoked_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_mcp_keys_wallet ON sparta_mcp_keys(wallet_address, revoked_at);
CREATE INDEX IF NOT EXISTS idx_mcp_keys_hash ON sparta_mcp_keys(key_hash);
