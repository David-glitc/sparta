import { type Batch, type Db, stmt, write } from "@/server/db";
import { type ProfileRow, type ProfileUpsert } from "../model";

export interface ProfilesDao {
  getByHandle(handle: string): Promise<ProfileRow | null>;
  upsert(p: ProfileUpsert, tx?: Batch): Promise<void>;
}

export function newProfilesDao(db: Db): ProfilesDao {
  return {
    async getByHandle(handle) {
      const rows = await db.all<ProfileRow>(stmt(`SELECT * FROM sparta_profiles WHERE handle = ? LIMIT 1`, handle));

      return rows[0] ?? null;
    },
    async upsert(p, tx) {
      await write(
        db,
        stmt(
          `INSERT INTO sparta_profiles
            (handle, display_name, bio, avatar_url, favorite_clubs, favorite_players, favorite_sports, referral_code, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(handle) DO UPDATE SET
            display_name = excluded.display_name,
            bio = excluded.bio,
            avatar_url = excluded.avatar_url,
            favorite_clubs = excluded.favorite_clubs,
            favorite_players = excluded.favorite_players,
            favorite_sports = excluded.favorite_sports,
            referral_code = excluded.referral_code,
            updated_at = excluded.updated_at`,
          p.handle,
          p.displayName,
          p.bio,
          p.avatarUrl,
          JSON.stringify(p.favoriteClubs),
          JSON.stringify(p.favoritePlayers),
          JSON.stringify(p.favoriteSports),
          p.referralCode,
          p.updatedAt
        ),
        tx
      );
    },
  };
}
