import { Batch, type Db } from "@/server/db";
import { type AthletesDao, newAthletesDao } from "./dao/athletes";
import { type LeaguesDao, type SportsDao, newLeaguesDao, newSportsDao } from "./dao/catalog";
import { type FixturesDao, newFixturesDao } from "./dao/fixtures";
import { type IngestStateDao, newIngestStateDao } from "./dao/ingest-state";
import { type OracleDao, newOracleDao } from "./dao/oracle";
import { type SeasonsDao, newSeasonsDao } from "./dao/seasons";
import { type TeamLeaguesDao, type TeamsDao, newTeamLeaguesDao, newTeamsDao } from "./dao/teams";
import { type Athlete, type IngestState, type League, type ScoreboardSnapshot, type Sport, type Standings, type Team } from "./model";

export interface Repository {
  sports: Pick<SportsDao, "list">;
  leagues: Pick<LeaguesDao, "list" | "get">;
  seasons: Pick<SeasonsDao, "current" | "standings">;
  teams: Pick<TeamsDao, "get" | "list">;
  teamLeagues: Pick<TeamLeaguesDao, "teamIdsForLeague">;
  athletes: Pick<AthletesDao, "list">;
  fixtures: Pick<FixturesDao, "get" | "list">;
  oracle: Pick<OracleDao, "get">;
  ingestState: Pick<IngestStateDao, "list">;

  syncCatalog(sports: Sport[], leagues: League[]): Promise<void>;
  saveScoreboard(s: ScoreboardSnapshot): Promise<void>;
  saveLeagueTeams(leagueId: string, teams: Team[]): Promise<void>;
  saveRoster(athletes: Athlete[]): Promise<void>;
  saveStandings(s: Standings): Promise<void>;
  saveIngestState(states: IngestState[]): Promise<void>;
}

// D1 caps statements per batch; a snapshot larger than this commits in chunks, each atomic on its own.
const MAX_BATCH = 400;

function contentHash(value: unknown): string {
  const text = JSON.stringify(value, (k: string, v: unknown) => (k === "updatedAt" ? undefined : v));
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }

  return (h >>> 0).toString(36);
}

export function newRepository(db: Db): Repository {
  const sports = newSportsDao(db);
  const leagues = newLeaguesDao(db);
  const seasons = newSeasonsDao(db);
  const teams = newTeamsDao(db);
  const teamLeagues = newTeamLeaguesDao(db);
  const athletes = newAthletesDao(db);
  const fixtures = newFixturesDao(db);
  const oracle = newOracleDao(db);
  const ingestState = newIngestStateDao(db);

  const commit = async (tx: Batch) => {
    for (let i = 0; i < tx.stmts.length; i += MAX_BATCH) {
      await db.batch(tx.stmts.slice(i, i + MAX_BATCH));
    }
  };

  return {
    sports,
    leagues,
    seasons,
    teams,
    teamLeagues,
    athletes,
    fixtures,
    oracle,
    ingestState,

    async syncCatalog(sportList, leagueList) {
      const tx = new Batch();
      for (const s of sportList) await sports.upsert(s, tx);
      for (const l of leagueList) await leagues.upsert(l, tx);

      await commit(tx);
    },

    async saveScoreboard(s) {
      const tx = new Batch();
      if (s.season) {
        await seasons.upsert(s.season, tx);
        await seasons.clearCurrent(s.league.id, s.season.id, tx);
      }
      for (const t of s.teams) {
        await teams.upsert(t, contentHash(t), tx);
        await teamLeagues.link(t.id, s.league.id, tx);
      }
      for (const a of s.athletes) await athletes.upsert(a, contentHash(a), tx);
      for (const f of s.fixtures) await fixtures.upsert(f, contentHash(f), tx);
      for (const v of s.verifiers) await oracle.upsert(v, tx);

      await commit(tx);
    },

    async saveLeagueTeams(leagueId, teamList) {
      const tx = new Batch();
      for (const t of teamList) {
        await teams.upsert(t, contentHash(t), tx);
        await teamLeagues.link(t.id, leagueId, tx);
      }

      await commit(tx);
    },

    async saveRoster(athleteList) {
      const tx = new Batch();
      for (const a of athleteList) await athletes.upsert(a, contentHash(a), tx);

      await commit(tx);
    },

    saveStandings(s) {
      return seasons.saveStandings(s);
    },

    async saveIngestState(states) {
      const tx = new Batch();
      for (const s of states) await ingestState.save(s, tx);

      await commit(tx);
    },
  };
}
