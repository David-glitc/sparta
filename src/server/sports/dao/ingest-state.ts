import { type Batch, type Db, stmt, write } from "@/server/db";
import { type IngestState } from "../model";

export interface IngestStateDao {
  list(): Promise<IngestState[]>;
  save(s: IngestState, tx?: Batch): Promise<void>;
}

interface IngestStateRow {
  league_id: string;
  last_run_at: string | null;
  last_ok_at: string | null;
  last_error: string | null;
  fixtures_seen: number;
  wide_window_at: string | null;
  standings_at: string | null;
  teams_at: string | null;
  roster_cursor: number;
}

export function newIngestStateDao(db: Db): IngestStateDao {
  return {
    async list() {
      const rows = await db.all<IngestStateRow>(
        stmt(
          `SELECT league_id, last_run_at, last_ok_at, last_error, fixtures_seen, wide_window_at, standings_at, teams_at, roster_cursor
           FROM ingest_state`
        )
      );

      return rows.map((r) => ({
        leagueId: r.league_id,
        lastRunAt: r.last_run_at,
        lastOkAt: r.last_ok_at,
        lastError: r.last_error,
        fixturesSeen: r.fixtures_seen,
        wideWindowAt: r.wide_window_at,
        standingsAt: r.standings_at,
        teamsAt: r.teams_at,
        rosterCursor: r.roster_cursor,
      }));
    },
    save(s, tx) {
      return write(
        db,
        stmt(
          `INSERT INTO ingest_state (league_id, last_run_at, last_ok_at, last_error, fixtures_seen, wide_window_at, standings_at, teams_at, roster_cursor)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(league_id) DO UPDATE SET
             last_run_at = excluded.last_run_at, last_ok_at = excluded.last_ok_at, last_error = excluded.last_error,
             fixtures_seen = excluded.fixtures_seen, wide_window_at = excluded.wide_window_at,
             standings_at = excluded.standings_at, teams_at = excluded.teams_at, roster_cursor = excluded.roster_cursor`,
          s.leagueId,
          s.lastRunAt,
          s.lastOkAt,
          s.lastError,
          s.fixturesSeen,
          s.wideWindowAt,
          s.standingsAt,
          s.teamsAt,
          s.rosterCursor
        ),
        tx
      );
    },
  };
}
