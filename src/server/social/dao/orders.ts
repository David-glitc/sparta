import { type Batch, type Db, stmt, write } from "@/server/db";
import { type NewOrder } from "../model";

export interface OrdersDao {
  insert(o: NewOrder, tx?: Batch): Promise<void>;
  // For a database that has not had d1/orders-side.sql applied yet. Drops the side, so a sell is
  // stored like a buy; delete this once every database has the column.
  insertWithoutSide(o: NewOrder, tx?: Batch): Promise<void>;
}

// Thrown by D1 when sparta_orders predates d1/orders-side.sql.
export function isMissingSideColumn(err: unknown): boolean {
  return err instanceof Error && /no column named side/i.test(err.message);
}

export function newOrdersDao(db: Db): OrdersDao {
  return {
    async insert(o, tx) {
      await write(
        db,
        stmt(
          `INSERT OR IGNORE INTO sparta_orders
            (id, idempotency_key, market_id, outcome, side, order_type, limit_price, amount_usd, shares, avg_price, creator_handle, creator_fee_usd, wallet_address, mode, tx_signature, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          o.id,
          o.idempotencyKey,
          o.marketId,
          o.outcome,
          o.side ?? "buy",
          o.orderType ?? "market",
          o.limitPrice ?? null,
          o.amountUsd,
          o.shares,
          o.avgPrice,
          o.creatorHandle,
          o.creatorFeeUsd,
          o.walletAddress ?? null,
          o.mode ?? "solana-devnet",
          o.txSignature ?? null,
          o.createdAt
        ),
        tx
      );
    },
    async insertWithoutSide(o, tx) {
      await write(
        db,
        stmt(
          `INSERT OR IGNORE INTO sparta_orders
            (id, idempotency_key, market_id, outcome, amount_usd, shares, avg_price, creator_handle, creator_fee_usd, wallet_address, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          o.id,
          o.idempotencyKey,
          o.marketId,
          o.outcome,
          o.amountUsd,
          o.shares,
          o.avgPrice,
          o.creatorHandle,
          o.creatorFeeUsd,
          o.walletAddress ?? null,
          o.createdAt
        ),
        tx
      );
    },
  };
}
