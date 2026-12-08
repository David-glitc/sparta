import { type Batch, type Db, stmt, write } from "@/server/db";
import { type League, type Sport } from "../model";

export interface SportsDao {
  list(): Promise<Sport[]>;
  upsert(s: Sport, tx?: Batch): Promise<void>;
}

export interface LeaguesDao {
  list(sportId: string | null): Promise<League[]>;
  get(id: string): Promise<League | null>;
  upsert(l: League, tx?: Batch): Promise<void>;
}

interface SportRow {
  id: string;
  name: string;
  display_order: number;
}

interface LeagueRow {
  id: string;
  sport_id: string;
  name: string;
  short_name: string;
  provider_path: string | null;
  accent: string;
  official_source_name: string;
  official_source_url: string;
  dispute_window_secs: number;
  display_order: number;
  is_active: number;
}

const LEAGUE_COLUMNS = `id, sport_id, name, short_name, provider_path, accent,
  official_source_name, official_source_url, dispute_window_secs, display_order, is_active`;

function toLeague(r: LeagueRow): League {
  return {
    id: r.id,
    sportId: r.sport_id,
    name: r.name,
    shortName: r.short_name,
    providerPath: r.provider_path,
    accent: r.accent,
    officialSourceName: r.official_source_name,
    officialSourceUrl: r.official_source_url,
    disputeWindowSecs: r.dispute_window_secs,
    displayOrder: r.display_order,
    isActive: r.is_active === 1,
  };
}

export function newSportsDao(db: Db): SportsDao {
  return {
    async list() {
      const rows = await db.all<SportRow>(stmt(`SELECT id, name, display_order FROM sports ORDER BY display_order, id`));

      return rows.map((r) => ({ id: r.id, name: r.name, displayOrder: r.display_order }));
    },
    upsert(s, tx) {
      return write(
        db,
        stmt(
          `INSERT INTO sports (id, name, display_order) VALUES (?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET name = excluded.name, display_order = excluded.display_order
           WHERE sports.name <> excluded.name OR sports.display_order <> excluded.display_order`,
          s.id,
          s.name,
          s.displayOrder
        ),
        tx
      );
    },
  };
}

export function newLeaguesDao(db: Db): LeaguesDao {
  return {
    async list(sportId) {
      const rows = sportId
        ? await db.all<LeagueRow>(stmt(`SELECT ${LEAGUE_COLUMNS} FROM leagues WHERE sport_id = ? ORDER BY display_order, id`, sportId))
        : await db.all<LeagueRow>(stmt(`SELECT ${LEAGUE_COLUMNS} FROM leagues ORDER BY display_order, id`));

      return rows.map(toLeague);
    },
    async get(id) {
      const rows = await db.all<LeagueRow>(stmt(`SELECT ${LEAGUE_COLUMNS} FROM leagues WHERE id = ?`, id));

      return rows[0] ? toLeague(rows[0]) : null;
    },
    upsert(l, tx) {
      return write(
        db,
        stmt(
          `INSERT INTO leagues (${LEAGUE_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             sport_id = excluded.sport_id, name = excluded.name, short_name = excluded.short_name,
             provider_path = excluded.provider_path, accent = excluded.accent,
             official_source_name = excluded.official_source_name, official_source_url = excluded.official_source_url,
             dispute_window_secs = excluded.dispute_window_secs, display_order = excluded.display_order,
             is_active = excluded.is_active`,
          l.id,
          l.sportId,
          l.name,
          l.shortName,
          l.providerPath,
          l.accent,
          l.officialSourceName,
          l.officialSourceUrl,
          l.disputeWindowSecs,
          l.displayOrder,
          l.isActive ? 1 : 0
        ),
        tx
      );
    },
  };
}
