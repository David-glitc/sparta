import { type Batch, type Db, stmt, write } from "@/server/db";
import { type NewSubscriber } from "../model";

export interface NewsletterDao {
  subscribe(s: NewSubscriber, tx?: Batch): Promise<void>;
}

export function newNewsletterDao(db: Db): NewsletterDao {
  return {
    async subscribe(s, tx) {
      await write(
        db,
        stmt(`INSERT OR IGNORE INTO sparta_newsletter (email, source, created_at) VALUES (?, ?, ?)`, s.email, s.source, s.createdAt),
        tx
      );
    },
  };
}
