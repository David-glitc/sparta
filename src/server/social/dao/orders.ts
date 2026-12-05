import { Batch, Db, stmt, write } from "@/server/db";
import { NewOrder } from "../model";

export interface OrdersDao {
  insert(o: NewOrder, tx?: Batch): Promise<void>;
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
  };
}
