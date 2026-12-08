import { type Batch, type Db, stmt, write } from "@/server/db";
import { type Competitor, type Fixture, type FixtureEvent, type FixtureListParams, type FixtureWrite } from "../model";
import { addClause, addKeyset, newWhere, whereSql } from "./keyset";
import { parseOwnJson } from "@/lib/json-guards";

export interface FixturesDao {
  get(id: string): Promise<(Fixture & Pick<FixtureWrite, "stats" | "events">) | null>;
  list(p: FixtureListParams): Promise<Fixture[]>;
  upsert(f: FixtureWrite, hash: string, tx?: Batch): Promise<void>;
}

interface FixtureRow {
  id: string;
  provider_id: string;
  sport_id: string;
  league_id: string;
  season_id: string | null;
  name: string;
  status: Fixture["status"];
  clock: string | null;
  period: number | null;
  kickoff_at: string;
  venue_name: string | null;
  venue_city: string | null;
  home_team_id: string | null;
  away_team_id: string | null;
  home_score: string | null;
  away_score: string | null;
  competitors_json: string;
  updated_at: string;
}

interface FixtureDetailRow extends FixtureRow {
  stats_json: string | null;
  events_json: string | null;
}

const LIST_COLUMNS = `id, provider_id, sport_id, league_id, season_id, name, status, clock, period, kickoff_at,
  venue_name, venue_city, home_team_id, away_team_id, home_score, away_score, competitors_json, updated_at`;

function toFixture(r: FixtureRow): Fixture {
  return {
    id: r.id,
    providerId: r.provider_id,
    sportId: r.sport_id,
    leagueId: r.league_id,
    seasonId: r.season_id,
    name: r.name,
    status: r.status,
    clock: r.clock,
    period: r.period,
    kickoffAt: r.kickoff_at,
    venueName: r.venue_name,
    venueCity: r.venue_city,
    homeTeamId: r.home_team_id,
    awayTeamId: r.away_team_id,
    homeScore: r.home_score,
    awayScore: r.away_score,
    competitors: parseOwnJson<Competitor[]>(r.competitors_json),
    updatedAt: r.updated_at,
  };
}

export function newFixturesDao(db: Db): FixturesDao {
  return {
    async get(id) {
      const rows = await db.all<FixtureDetailRow>(
        stmt(`SELECT ${LIST_COLUMNS}, stats_json, events_json FROM fixtures WHERE id = ?`, id)
      );
      const r = rows.at(0);
      if (!r) return null;

      return {
        ...toFixture(r),
        stats: r.stats_json ? parseOwnJson<FixtureWrite["stats"]>(r.stats_json) : null,
        events: r.events_json ? parseOwnJson<FixtureEvent[]>(r.events_json) : [],
      };
    },
    async list(p) {
      const w = newWhere();
      if (p.leagueId) addClause(w, `league_id = ?`, p.leagueId);
      if (p.sportId) addClause(w, `sport_id = ?`, p.sportId);
      if (p.teamId) addClause(w, `(home_team_id = ? OR away_team_id = ?)`, p.teamId, p.teamId);
      if (p.status) addClause(w, `status = ?`, p.status);
      if (p.from) addClause(w, `kickoff_at >= ?`, p.from);
      if (p.to) addClause(w, `kickoff_at < ?`, p.to);
      addKeyset(w, "kickoff_at", p.after, p.order);
      const dir = p.order === "asc" ? "ASC" : "DESC";

      const rows = await db.all<FixtureRow>(
        stmt(
          `SELECT ${LIST_COLUMNS} FROM fixtures ${whereSql(w)} ORDER BY kickoff_at ${dir}, id ${dir} LIMIT ?`,
          ...w.params,
          p.limit + 1
        )
      );

      return rows.map(toFixture);
    },
    upsert(f, hash, tx) {
      return write(
        db,
        stmt(
          `INSERT INTO fixtures (id, provider_id, sport_id, league_id, season_id, name, status, clock, period, kickoff_at,
             venue_name, venue_city, home_team_id, away_team_id, home_score, away_score, competitors_json, stats_json,
             events_json, content_hash, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             season_id = COALESCE(excluded.season_id, fixtures.season_id), name = excluded.name, status = excluded.status,
             clock = excluded.clock, period = excluded.period, kickoff_at = excluded.kickoff_at,
             venue_name = excluded.venue_name, venue_city = excluded.venue_city,
             home_team_id = excluded.home_team_id, away_team_id = excluded.away_team_id,
             home_score = excluded.home_score, away_score = excluded.away_score,
             competitors_json = excluded.competitors_json, stats_json = excluded.stats_json,
             events_json = excluded.events_json, content_hash = excluded.content_hash, updated_at = excluded.updated_at
           WHERE fixtures.content_hash <> excluded.content_hash`,
          f.id,
          f.providerId,
          f.sportId,
          f.leagueId,
          f.seasonId,
          f.name,
          f.status,
          f.clock,
          f.period,
          f.kickoffAt,
          f.venueName,
          f.venueCity,
          f.homeTeamId,
          f.awayTeamId,
          f.homeScore,
          f.awayScore,
          JSON.stringify(f.competitors),
          f.stats ? JSON.stringify(f.stats) : null,
          f.events.length ? JSON.stringify(f.events) : null,
          hash,
          f.updatedAt
        ),
        tx
      );
    },
  };
}
