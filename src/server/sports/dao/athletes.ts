import { type Batch, type Db, stmt, write } from "@/server/db";
import { type Athlete, type NamedListParams } from "../model";
import { addClause, addKeyset, likePattern, newWhere, whereSql } from "./keyset";

export interface AthletesDao {
  list(p: NamedListParams): Promise<Athlete[]>;
  upsert(a: Athlete, hash: string, tx?: Batch): Promise<void>;
}

interface AthleteRow {
  id: string;
  sport_id: string;
  provider_id: string;
  team_id: string | null;
  full_name: string;
  short_name: string;
  position: string | null;
  jersey: string | null;
  country: string | null;
  headshot_url: string | null;
  updated_at: string;
}

function toAthlete(r: AthleteRow): Athlete {
  return {
    id: r.id,
    sportId: r.sport_id,
    providerId: r.provider_id,
    teamId: r.team_id,
    fullName: r.full_name,
    shortName: r.short_name,
    position: r.position,
    jersey: r.jersey,
    country: r.country,
    headshotUrl: r.headshot_url,
    updatedAt: r.updated_at,
  };
}

export function newAthletesDao(db: Db): AthletesDao {
  return {
    async list(p) {
      const w = newWhere();
      if (p.teamId) addClause(w, `team_id = ?`, p.teamId);
      if (p.sportId) addClause(w, `sport_id = ?`, p.sportId);
      if (p.leagueId) addClause(w, `team_id IN (SELECT team_id FROM team_leagues WHERE league_id = ?)`, p.leagueId);
      if (p.query) addClause(w, `full_name LIKE ? ESCAPE '\\'`, likePattern(p.query));
      addKeyset(w, "full_name", p.after, "asc");

      const rows = await db.all<AthleteRow>(
        stmt(
          `SELECT id, sport_id, provider_id, team_id, full_name, short_name, position, jersey, country, headshot_url, updated_at
           FROM athletes ${whereSql(w)} ORDER BY full_name, id LIMIT ?`,
          ...w.params,
          p.limit + 1
        )
      );

      return rows.map(toAthlete);
    },
    upsert(a, hash, tx) {
      return write(
        db,
        stmt(
          `INSERT INTO athletes (id, sport_id, provider_id, team_id, full_name, short_name, position, jersey, country, headshot_url, content_hash, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             team_id = COALESCE(excluded.team_id, athletes.team_id), full_name = excluded.full_name,
             short_name = excluded.short_name, position = COALESCE(excluded.position, athletes.position),
             jersey = COALESCE(excluded.jersey, athletes.jersey), country = COALESCE(excluded.country, athletes.country),
             headshot_url = COALESCE(excluded.headshot_url, athletes.headshot_url),
             content_hash = excluded.content_hash, updated_at = excluded.updated_at
           WHERE athletes.content_hash <> excluded.content_hash`,
          a.id,
          a.sportId,
          a.providerId,
          a.teamId,
          a.fullName,
          a.shortName,
          a.position,
          a.jersey,
          a.country,
          a.headshotUrl,
          hash,
          a.updatedAt
        ),
        tx
      );
    },
  };
}
