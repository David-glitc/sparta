import { type Batch, type Db, stmt, write } from "@/server/db";
import { type NamedListParams, type Team } from "../model";
import { addClause, addKeyset, likePattern, newWhere, whereSql } from "./keyset";

export interface TeamsDao {
  get(id: string): Promise<Team | null>;
  list(p: NamedListParams): Promise<Team[]>;
  upsert(t: Team, hash: string, tx?: Batch): Promise<void>;
}

export interface TeamLeaguesDao {
  teamIdsForLeague(leagueId: string): Promise<string[]>;
  link(teamId: string, leagueId: string, tx?: Batch): Promise<void>;
}

interface TeamRow {
  id: string;
  sport_id: string;
  provider_id: string;
  code: string;
  name: string;
  short_name: string;
  color_1: string;
  color_2: string;
  color_3: string;
  logo_url: string | null;
  updated_at: string;
}

const COLUMNS = `t.id, t.sport_id, t.provider_id, t.code, t.name, t.short_name, t.color_1, t.color_2, t.color_3, t.logo_url, t.updated_at`;

function toTeam(r: TeamRow): Team {
  return {
    id: r.id,
    sportId: r.sport_id,
    providerId: r.provider_id,
    code: r.code,
    name: r.name,
    shortName: r.short_name,
    colors: [r.color_1, r.color_2, r.color_3],
    logoUrl: r.logo_url,
    updatedAt: r.updated_at,
  };
}

export function newTeamsDao(db: Db): TeamsDao {
  return {
    async get(id) {
      const rows = await db.all<TeamRow>(stmt(`SELECT ${COLUMNS} FROM teams t WHERE t.id = ?`, id));

      return rows[0] ? toTeam(rows[0]) : null;
    },
    async list(p) {
      const w = newWhere();
      if (p.leagueId) addClause(w, `t.id IN (SELECT team_id FROM team_leagues WHERE league_id = ?)`, p.leagueId);
      if (p.sportId) addClause(w, `t.sport_id = ?`, p.sportId);
      if (p.query) addClause(w, `(t.name LIKE ? ESCAPE '\\' OR t.code LIKE ? ESCAPE '\\')`, likePattern(p.query), likePattern(p.query));
      addKeyset(w, "t.name", p.after, "asc");

      const rows = await db.all<TeamRow>(
        stmt(`SELECT ${COLUMNS} FROM teams t ${whereSql(w)} ORDER BY t.name, t.id LIMIT ?`, ...w.params, p.limit + 1)
      );

      return rows.map(toTeam);
    },
    upsert(t, hash, tx) {
      return write(
        db,
        stmt(
          `INSERT INTO teams (id, sport_id, provider_id, code, name, short_name, color_1, color_2, color_3, logo_url, content_hash, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             code = excluded.code, name = excluded.name, short_name = excluded.short_name,
             color_1 = excluded.color_1, color_2 = excluded.color_2, color_3 = excluded.color_3,
             logo_url = excluded.logo_url, content_hash = excluded.content_hash, updated_at = excluded.updated_at
           WHERE teams.content_hash <> excluded.content_hash`,
          t.id,
          t.sportId,
          t.providerId,
          t.code,
          t.name,
          t.shortName,
          t.colors[0],
          t.colors[1],
          t.colors[2],
          t.logoUrl,
          hash,
          t.updatedAt
        ),
        tx
      );
    },
  };
}

export function newTeamLeaguesDao(db: Db): TeamLeaguesDao {
  return {
    async teamIdsForLeague(leagueId) {
      const rows = await db.all<{ team_id: string }>(
        stmt(`SELECT team_id FROM team_leagues WHERE league_id = ? ORDER BY team_id`, leagueId)
      );

      return rows.map((r) => r.team_id);
    },
    link(teamId, leagueId, tx) {
      return write(db, stmt(`INSERT OR IGNORE INTO team_leagues (team_id, league_id) VALUES (?, ?)`, teamId, leagueId), tx);
    },
  };
}
