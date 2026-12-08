import { type Batch, type Db, stmt, write } from "@/server/db";
import { type CopyFollow, type CopyFollowView, type FollowStatus } from "../model";

export interface FollowsDao {
  get(id: string): Promise<CopyFollow | null>;
  listForFollower(followerHandle: string): Promise<CopyFollowView[]>;
  activeForLeader(leaderHandle: string): Promise<CopyFollow[]>;
  countActiveForFollower(followerHandle: string): Promise<number>;
  countCopiers(leaderHandle: string): Promise<number>;
  upsert(f: CopyFollow, tx?: Batch): Promise<void>;
  setStatus(id: string, status: FollowStatus, updatedAt: string, tx?: Batch): Promise<void>;
}

interface FollowRow {
  id: string;
  follower_handle: string;
  leader_handle: string;
  per_trade_usd: number;
  budget_usd: number;
  max_price: number;
  status: FollowStatus;
  created_at: string;
  updated_at: string;
}

interface FollowViewRow extends FollowRow {
  spent_usd: number;
  fills: number;
}

const COLUMNS = `f.id, f.follower_handle, f.leader_handle, f.per_trade_usd, f.budget_usd, f.max_price, f.status, f.created_at, f.updated_at`;

function toFollow(r: FollowRow): CopyFollow {
  return {
    id: r.id,
    followerHandle: r.follower_handle,
    leaderHandle: r.leader_handle,
    perTradeUsd: r.per_trade_usd,
    budgetUsd: r.budget_usd,
    maxPrice: r.max_price,
    status: r.status,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function newFollowsDao(db: Db): FollowsDao {
  return {
    async get(id) {
      const rows = await db.all<FollowRow>(stmt(`SELECT ${COLUMNS} FROM copy_follows f WHERE f.id = ?`, id));

      return rows[0] ? toFollow(rows[0]) : null;
    },
    async listForFollower(followerHandle) {
      const rows = await db.all<FollowViewRow>(
        stmt(
          `SELECT ${COLUMNS},
             COALESCE(SUM(CASE WHEN c.status = 'filled' THEN c.amount_usd END), 0) AS spent_usd,
             COUNT(CASE WHEN c.status = 'filled' THEN 1 END) AS fills
           FROM copy_follows f LEFT JOIN copy_fills c ON c.follow_id = f.id
           WHERE f.follower_handle = ? AND f.status <> 'stopped'
           GROUP BY f.id ORDER BY f.created_at DESC`,
          followerHandle
        )
      );

      return rows.map((r) => ({ ...toFollow(r), spentUsd: r.spent_usd, fills: r.fills }));
    },
    async activeForLeader(leaderHandle) {
      const rows = await db.all<FollowRow>(
        stmt(`SELECT ${COLUMNS} FROM copy_follows f WHERE f.leader_handle = ? AND f.status = 'active'`, leaderHandle)
      );

      return rows.map(toFollow);
    },
    async countActiveForFollower(followerHandle) {
      const rows = await db.all<{ n: number }>(
        stmt(`SELECT COUNT(*) AS n FROM copy_follows WHERE follower_handle = ? AND status = 'active'`, followerHandle)
      );

      return rows[0]?.n ?? 0;
    },
    async countCopiers(leaderHandle) {
      const rows = await db.all<{ n: number }>(
        stmt(`SELECT COUNT(*) AS n FROM copy_follows WHERE leader_handle = ? AND status = 'active'`, leaderHandle)
      );

      return rows[0]?.n ?? 0;
    },
    upsert(f, tx) {
      return write(
        db,
        stmt(
          `INSERT INTO copy_follows (id, follower_handle, leader_handle, per_trade_usd, budget_usd, max_price, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(follower_handle, leader_handle) DO UPDATE SET
             per_trade_usd = excluded.per_trade_usd, budget_usd = excluded.budget_usd, max_price = excluded.max_price,
             status = excluded.status, updated_at = excluded.updated_at`,
          f.id,
          f.followerHandle,
          f.leaderHandle,
          f.perTradeUsd,
          f.budgetUsd,
          f.maxPrice,
          f.status,
          f.createdAt,
          f.updatedAt
        ),
        tx
      );
    },
    setStatus(id, status, updatedAt, tx) {
      return write(db, stmt(`UPDATE copy_follows SET status = ?, updated_at = ? WHERE id = ?`, status, updatedAt, id), tx);
    },
  };
}
