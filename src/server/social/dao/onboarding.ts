import { type Batch, type Db, stmt, write } from "@/server/db";
import { type NewOnboarding } from "../model";

export interface OnboardingDao {
  insert(o: NewOnboarding, tx?: Batch): Promise<void>;
}

export function newOnboardingDao(db: Db): OnboardingDao {
  return {
    async insert(o, tx) {
      await write(
        db,
        stmt(
          `INSERT INTO sparta_onboarding (id, handle, avatar_id, favorite_sports, experience, platforms, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          o.id,
          o.handle,
          o.avatarId,
          JSON.stringify(o.favoriteSports),
          o.experience,
          JSON.stringify(o.platforms),
          o.createdAt
        ),
        tx
      );
    },
  };
}
