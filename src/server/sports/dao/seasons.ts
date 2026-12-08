import { type Batch, type Db, stmt, write } from "@/server/db";
import { type Season, type Standings, type StandingsGroup } from "../model";
import { parseOwnJson } from "@/lib/json-guards";

export interface SeasonsDao {
  current(leagueId: string): Promise<Season | null>;
  standings(seasonId: string): Promise<Standings | null>;
  upsert(s: Season, tx?: Batch): Promise<void>;
  clearCurrent(leagueId: string, keepSeasonId: string, tx?: Batch): Promise<void>;
  saveStandings(s: Standings, tx?: Batch): Promise<void>;
}

interface SeasonRow {
  id: string;
  league_id: string;
  year: number;
  label: string;
  starts_at: string | null;
  ends_at: string | null;
  is_current: number;
  logo_url: string | null;
  updated_at: string;
}

interface StandingsRowDb {
  id: string;
  league_id: string;
  standings_json: string | null;
  standings_updated_at: string | null;
}

function toSeason(r: SeasonRow): Season {
  return {
    id: r.id,
    leagueId: r.league_id,
    year: r.year,
    label: r.label,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    isCurrent: r.is_current === 1,
    logoUrl: r.logo_url,
    updatedAt: r.updated_at,
  };
}

export function newSeasonsDao(db: Db): SeasonsDao {
  return {
    async current(leagueId) {
      const rows = await db.all<SeasonRow>(
        stmt(
          `SELECT id, league_id, year, label, starts_at, ends_at, is_current, logo_url, updated_at
           FROM seasons WHERE league_id = ? ORDER BY is_current DESC, year DESC LIMIT 1`,
          leagueId
        )
      );

      return rows[0] ? toSeason(rows[0]) : null;
    },
    async standings(seasonId) {
      const rows = await db.all<StandingsRowDb>(
        stmt(`SELECT id, league_id, standings_json, standings_updated_at FROM seasons WHERE id = ?`, seasonId)
      );
      const r = rows.at(0);
      if (!r || !r.standings_json || !r.standings_updated_at) return null;

      return {
        seasonId: r.id,
        leagueId: r.league_id,
        groups: parseOwnJson<StandingsGroup[]>(r.standings_json),
        updatedAt: r.standings_updated_at,
      };
    },
    upsert(s, tx) {
      return write(
        db,
        stmt(
          `INSERT INTO seasons (id, league_id, year, label, starts_at, ends_at, is_current, logo_url, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             label = excluded.label, starts_at = excluded.starts_at, ends_at = excluded.ends_at,
             is_current = excluded.is_current, logo_url = excluded.logo_url, updated_at = excluded.updated_at
           WHERE seasons.label IS NOT excluded.label OR seasons.starts_at IS NOT excluded.starts_at
             OR seasons.ends_at IS NOT excluded.ends_at OR seasons.is_current IS NOT excluded.is_current
             OR seasons.logo_url IS NOT excluded.logo_url`,
          s.id,
          s.leagueId,
          s.year,
          s.label,
          s.startsAt,
          s.endsAt,
          s.isCurrent ? 1 : 0,
          s.logoUrl,
          s.updatedAt
        ),
        tx
      );
    },
    clearCurrent(leagueId, keepSeasonId, tx) {
      return write(
        db,
        stmt(`UPDATE seasons SET is_current = 0 WHERE league_id = ? AND id <> ? AND is_current = 1`, leagueId, keepSeasonId),
        tx
      );
    },
    saveStandings(s, tx) {
      return write(
        db,
        stmt(
          `UPDATE seasons SET standings_json = ?, standings_updated_at = ? WHERE id = ?`,
          JSON.stringify(s.groups),
          s.updatedAt,
          s.seasonId
        ),
        tx
      );
    },
  };
}
