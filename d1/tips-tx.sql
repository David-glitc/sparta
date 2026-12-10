-- SPARTA Live On-Chain Tips Settlement Columns
ALTER TABLE sparta_tips ADD COLUMN tx_signature TEXT;
ALTER TABLE sparta_tips ADD COLUMN from_wallet TEXT;
ALTER TABLE sparta_tips ADD COLUMN to_wallet TEXT;
ALTER TABLE sparta_tips ADD COLUMN post_id TEXT;
