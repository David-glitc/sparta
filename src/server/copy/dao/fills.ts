import { type Db, stmt } from "@/server/db";
import { type CopyFill } from "../model";

export interface FillsDao {
  recentForFollower(followerHandle: string, limit: number): Promise<CopyFill[]>;
  insertWithinBudget(f: CopyFill): Promise<boolean>;
  insertSkipped(f: CopyFill): Promise<void>;
}

interface FillRow {
  id: string;
  follow_id: string;
  leader_order_id: string;
  follower_handle: string;
  leader_handle: string;
  market_id: string;
  market_question: string;
  outcome: CopyFill["outcome"];
  status: CopyFill["status"];
  amount_usd: number;
  shares: number;
  price: number;
  reason: string | null;
  created_at: string;
}

const INSERT_COLUMNS = `id, follow_id, leader_order_id, follower_handle, leader_handle, market_id, market_question,
  outcome, status, amount_usd, shares, price, reason, created_at`;

function values(f: CopyFill) {
  return [
    f.id,
    f.followId,
    f.leaderOrderId,
    f.followerHandle,
    f.leaderHandle,
    f.marketId,
    f.marketQuestion,
    f.outcome,
    f.status,
    f.amountUsd,
    f.shares,
    f.price,
    f.reason,
    f.createdAt,
  ];
}

export function newFillsDao(db: Db): FillsDao {
  return {
    async recentForFollower(followerHandle, limit) {
      const rows = await db.all<FillRow>(
        stmt(`SELECT ${INSERT_COLUMNS} FROM copy_fills WHERE follower_handle = ? ORDER BY created_at DESC LIMIT ?`, followerHandle, limit)
      );

      return rows.map((r) => ({
        id: r.id,
        followId: r.follow_id,
        leaderOrderId: r.leader_order_id,
        followerHandle: r.follower_handle,
        leaderHandle: r.leader_handle,
        marketId: r.market_id,
        marketQuestion: r.market_question,
        outcome: r.outcome,
        status: r.status,
        amountUsd: r.amount_usd,
        shares: r.shares,
        price: r.price,
        reason: r.reason,
        createdAt: r.created_at,
      }));
    },
    // One statement reads the follow's live budget and spend and inserts only if the fill fits,
    // so concurrent leader fills cannot overspend; RETURNING tells the caller whether it landed.
    async insertWithinBudget(f) {
      const rows = await db.all<{ id: string }>(
        stmt(
          `INSERT OR IGNORE INTO copy_fills (${INSERT_COLUMNS})
           SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
           WHERE EXISTS (
             SELECT 1 FROM copy_follows f
             WHERE f.id = ? AND f.status = 'active'
               AND (SELECT COALESCE(SUM(amount_usd), 0) FROM copy_fills WHERE follow_id = f.id AND status = 'filled') + ? <= f.budget_usd + 1e-9
           )
           RETURNING id`,
          ...values(f),
          f.followId,
          f.amountUsd
        )
      );

      return rows.length > 0;
    },
    async insertSkipped(f) {
      await db.batch([stmt(`INSERT OR IGNORE INTO copy_fills (${INSERT_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, ...values(f))]);
    },
  };
}
