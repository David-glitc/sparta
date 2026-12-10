import { type Batch, type Db, stmt, write } from "@/server/db";
import { type NewTip } from "../model";

export interface TipsDao {
  insert(t: NewTip, tx?: Batch): Promise<void>;
  insertLegacy(t: NewTip, tx?: Batch): Promise<void>;
}

// Thrown by D1 when sparta_tips predates d1/tips-tx.sql.
export function isMissingTipTxColumn(err: unknown): boolean {
  return (
    err instanceof Error &&
    /no column named (tx_signature|from_wallet|to_wallet|post_id)/i.test(err.message)
  );
}

export function newTipsDao(db: Db): TipsDao {
  return {
    async insert(t, tx) {
      await write(
        db,
        stmt(
          `INSERT OR IGNORE INTO sparta_tips
            (id, to_handle, amount, token, tx_signature, from_wallet, to_wallet, post_id, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          t.id,
          t.toHandle,
          t.amount,
          t.token,
          t.txSignature ?? null,
          t.fromWallet ?? null,
          t.toWallet ?? null,
          t.postId ?? null,
          t.createdAt
        ),
        tx
      );
    },
    async insertLegacy(t, tx) {
      await write(
        db,
        stmt(
          `INSERT OR IGNORE INTO sparta_tips (id, to_handle, amount, token, created_at)
           VALUES (?, ?, ?, ?, ?)`,
          t.id,
          t.toHandle,
          t.amount,
          t.token,
          t.createdAt
        ),
        tx
      );
    },
  };
}
