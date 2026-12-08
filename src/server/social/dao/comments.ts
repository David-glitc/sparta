import { type Batch, type Db, stmt, write } from "@/server/db";
import { type CommentRow, type NewComment } from "../model";

export interface CommentsDao {
  insert(c: NewComment, tx?: Batch): Promise<void>;
  listForPost(postId: string, limit: number): Promise<CommentRow[]>;
}

export function newCommentsDao(db: Db): CommentsDao {
  return {
    async insert(c, tx) {
      await write(
        db,
        stmt(
          `INSERT OR IGNORE INTO sparta_comments (id, post_id, author_name, author_handle, body, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          c.id,
          c.postId,
          c.authorName,
          c.authorHandle,
          c.body,
          c.createdAt
        ),
        tx
      );
    },
    async listForPost(postId, limit) {
      return db.all<CommentRow>(
        stmt(
          `SELECT id, post_id, author_name, author_handle, body, created_at
           FROM sparta_comments WHERE post_id = ? ORDER BY created_at DESC LIMIT ?`,
          postId,
          limit
        )
      );
    },
  };
}
