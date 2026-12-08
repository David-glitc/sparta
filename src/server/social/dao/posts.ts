import { type Batch, type Db, stmt, write } from "@/server/db";
import { type NewPost, type PostRow, type ReactionField } from "../model";

export interface PostsDao {
  insert(p: NewPost, tx?: Batch): Promise<void>;
  listRecent(limit: number): Promise<PostRow[]>;
  addReaction(postId: string, field: ReactionField, delta: 1 | -1, tx?: Batch): Promise<void>;
}

// The column name is interpolated, so it comes from this map and never from the caller.
const REACTION_COLUMN: Record<ReactionField, string> = { likes: "likes", reposts: "reposts" };

export function newPostsDao(db: Db): PostsDao {
  return {
    async insert(p, tx) {
      await write(
        db,
        stmt(
          `INSERT OR IGNORE INTO sparta_posts
            (id, author_handle, author_name, body, tagged_markets, likes, reposts, created_at)
           VALUES (?, ?, ?, ?, ?, 1, 0, ?)`,
          p.id,
          p.authorHandle,
          p.authorName,
          p.body,
          JSON.stringify(p.taggedMarketIds),
          p.createdAt
        ),
        tx
      );
    },
    async listRecent(limit) {
      return db.all<PostRow>(
        stmt(
          `SELECT id, author_handle, author_name, body, tagged_markets, likes, reposts, created_at
           FROM sparta_posts ORDER BY created_at DESC LIMIT ?`,
          limit
        )
      );
    },
    async addReaction(postId, field, delta, tx) {
      const col = REACTION_COLUMN[field];
      await write(db, stmt(`UPDATE sparta_posts SET ${col} = MAX(0, ${col} + ?) WHERE id = ?`, delta, postId), tx);
    },
  };
}
