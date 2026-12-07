-- SPARTA orders: record whether an order bought or sold shares (Cloudflare D1)
-- Apply once to a database created before this column existed:
--   npx wrangler d1 execute sparta-db --remote --file d1/orders-side.sql
-- SQLite has no ADD COLUMN IF NOT EXISTS, so re-running this file fails with "duplicate column
-- name: side". That error means it is already applied. New databases get the column from schema.sql.

-- Without it a sell was stored like a buy, so a cashed-out position came back larger on reload.
-- Existing rows were all written as buys or as sells we cannot tell apart, so they default to 'buy'.
ALTER TABLE sparta_orders ADD COLUMN side TEXT NOT NULL DEFAULT 'buy' CHECK (side IN ('buy', 'sell'));
