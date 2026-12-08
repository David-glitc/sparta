import { type Batch, type Db, stmt, write } from "@/server/db";
import { type NewTip } from "../model";

export interface TipsDao {
  insert(t: NewTip, tx?: Batch): Promise<void>;
}

export function newTipsDao(db: Db): TipsDao {
  return {
    async insert(t, tx) {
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
