import { type Batch, type Db, stmt, write } from "@/server/db";
import { type TraderOrder } from "../model";

export interface TraderOrdersDao {
  recent(handle: string, limit: number): Promise<TraderOrder[]>;
  insert(o: TraderOrder, tx?: Batch): Promise<void>;
}

interface TraderOrderRow {
  order_id: string;
  trader_handle: string;
  market_id: string;
  market_question: string;
  side: TraderOrder["side"];
  outcome: TraderOrder["outcome"];
  amount_usd: number;
  price: number;
  created_at: string;
}

export function newTraderOrdersDao(db: Db): TraderOrdersDao {
  return {
    async recent(handle, limit) {
      const rows = await db.all<TraderOrderRow>(
        stmt(
          `SELECT order_id, trader_handle, market_id, market_question, side, outcome, amount_usd, price, created_at
           FROM trader_orders WHERE trader_handle = ? ORDER BY created_at DESC LIMIT ?`,
          handle,
          limit
        )
      );

      return rows.map((r) => ({
        orderId: r.order_id,
        traderHandle: r.trader_handle,
        marketId: r.market_id,
        marketQuestion: r.market_question,
        side: r.side,
        outcome: r.outcome,
        amountUsd: r.amount_usd,
        price: r.price,
        createdAt: r.created_at,
      }));
    },
    insert(o, tx) {
      return write(
        db,
        stmt(
          `INSERT OR IGNORE INTO trader_orders (order_id, trader_handle, market_id, market_question, side, outcome, amount_usd, price, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          o.orderId,
          o.traderHandle,
          o.marketId,
          o.marketQuestion,
          o.side,
          o.outcome,
          o.amountUsd,
          o.price,
          o.createdAt
        ),
        tx
      );
    },
  };
}
