-- Add buy/sell side, order type, limit price, mode, and tx signature to sparta_orders
ALTER TABLE sparta_orders ADD COLUMN side TEXT NOT NULL DEFAULT 'buy';
ALTER TABLE sparta_orders ADD COLUMN order_type TEXT NOT NULL DEFAULT 'market';
ALTER TABLE sparta_orders ADD COLUMN limit_price REAL;
ALTER TABLE sparta_orders ADD COLUMN mode TEXT NOT NULL DEFAULT 'solana-devnet';
ALTER TABLE sparta_orders ADD COLUMN tx_signature TEXT;
