import { LEAGUES, SPORTS } from "./catalog";
import { ErrFixtureNotFound, ErrLeagueNotFound, ErrStandingsNotFound, ErrTeamNotFound } from "./errors";
import {
  type Athlete,
  type Fixture,
  type FixtureDetail,
  type FixtureListParams,
  type IngestReport,
  type IngestState,
  type League,
  type NamedListParams,
  type OracleVerifier,
  type Page,
  type Season,
  type Sport,
  type Standings,
  type Team,
  type VerifierView,
} from "./model";
import { encodeCursor } from "./params";
import { BudgetExhausted, FetchBudget, type SportsProvider } from "./provider";
import { type Repository } from "./repository";

export interface SportsService {
  catalog(): Promise<Array<Sport & { leagues: League[] }>>;
  league(id: string): Promise<League & { season: Season | null }>;
  standings(leagueId: string): Promise<Standings>;
  fixtures(p: FixtureListParams): Promise<Page<Fixture>>;
  fixture(id: string): Promise<FixtureDetail>;
  teams(p: NamedListParams): Promise<Page<Team>>;
  team(id: string): Promise<Team & { roster: Athlete[] }>;
  athletes(p: NamedListParams): Promise<Page<Athlete>>;
  ingest(now: Date): Promise<IngestReport>;
}

export interface IngestLimits {
  fetchBudget: number;
  maxTeamLists: number;
  maxStandings: number;
  maxRosters: number;
}

const HOUR = 3_600_000;
const NARROW_BACK = 1 * 24 * HOUR;
const NARROW_AHEAD = 2 * 24 * HOUR;
const WIDE_BACK = 14 * 24 * HOUR;
const WIDE_AHEAD = 30 * 24 * HOUR;
const WIDE_EVERY = 6 * HOUR;
const STANDINGS_EVERY = 1 * HOUR;
const TEAMS_EVERY = 24 * HOUR;
const ROSTER_PAGE_LIMIT = 100;
const TEAM_SPORTS = new Set(["football", "basketball", "american-football", "baseball"]);

function page<T extends { id: string }>(rows: T[], limit: number, keyOf: (row: T) => string): Page<T> {
  if (rows.length <= limit) return { items: rows, nextCursor: null };
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  if (!last) return { items, nextCursor: null };

  return { items, nextCursor: encodeCursor({ key: keyOf(last), id: last.id }) };
}

function olderThan(iso: string | null, ms: number, now: Date): boolean {
  return !iso || now.getTime() - Date.parse(iso) >= ms;
}

export function verifierView(v: OracleVerifier, now: Date): VerifierView {
  const disputeEndsAt = v.resultAt ? new Date(Date.parse(v.resultAt) + v.disputeWindowSecs * 1000).toISOString() : null;
  if (v.settlementStatus === "settled" || v.settlementStatus === "void" || v.settlementStatus === "open") {
    return { ...v, phase: v.settlementStatus, disputeEndsAt };
  }
  const phase = disputeEndsAt && Date.parse(disputeEndsAt) <= now.getTime() ? "ready_to_settle" : "in_dispute_window";

  return { ...v, phase, disputeEndsAt };
}

function emptyState(leagueId: string): IngestState {
  return {
    leagueId,
    lastRunAt: null,
    lastOkAt: null,
    lastError: null,
    fixturesSeen: 0,
    wideWindowAt: null,
    standingsAt: null,
    teamsAt: null,
    rosterCursor: 0,
  };
}

export function newSportsService(repo: Repository, provider: (budget: FetchBudget) => SportsProvider, limits: IngestLimits): SportsService {
  const requireLeague = async (id: string) => {
    const league = await repo.leagues.get(id);
    if (!league) throw ErrLeagueNotFound;

    return league;
  };

  return {
    async catalog() {
      const [sports, leagues] = await Promise.all([repo.sports.list(), repo.leagues.list(null)]);

      return sports.map((s) => ({ ...s, leagues: leagues.filter((l) => l.sportId === s.id) }));
    },

    async league(id) {
      const league = await requireLeague(id);

      return { ...league, season: await repo.seasons.current(id) };
    },

    async standings(leagueId) {
      await requireLeague(leagueId);
      const season = await repo.seasons.current(leagueId);
      if (!season) throw ErrStandingsNotFound;
      const standings = await repo.seasons.standings(season.id);
      if (!standings) throw ErrStandingsNotFound;

      return standings;
    },

    async fixtures(p) {
      return page(await repo.fixtures.list(p), p.limit, (f) => f.kickoffAt);
    },

    async fixture(id) {
      const f = await repo.fixtures.get(id);
      if (!f) throw ErrFixtureNotFound;
      const v = await repo.oracle.get(id);

      return { ...f, verifier: v ? verifierView(v, new Date()) : null };
    },

    async teams(p) {
      return page(await repo.teams.list(p), p.limit, (t) => t.name);
    },

    async team(id) {
      const team = await repo.teams.get(id);
      if (!team) throw ErrTeamNotFound;
      const roster = await repo.athletes.list({
        sportId: null,
        leagueId: null,
        teamId: id,
        query: null,
        limit: ROSTER_PAGE_LIMIT,
        after: null,
      });

      return { ...team, roster: roster.slice(0, ROSTER_PAGE_LIMIT) };
    },

    async athletes(p) {
      return page(await repo.athletes.list(p), p.limit, (a) => a.fullName);
    },

    async ingest(now) {
      const startedAt = now.toISOString();
      const budget = new FetchBudget(limits.fetchBudget);
      const source = provider(budget);
      await repo.syncCatalog(SPORTS, LEAGUES);

      const known = new Map((await repo.ingestState.list()).map((s) => [s.leagueId, s]));
      const active = LEAGUES.filter((l) => l.isActive);
      const states = new Map(active.map((l) => [l.id, { ...(known.get(l.id) ?? emptyState(l.id)) }]));
      // Every active league has an entry from the line above; this keeps that true for any league.
      const stateOf = (league: League): IngestState => {
        let st = states.get(league.id);
        if (!st) {
          st = emptyState(league.id);
          states.set(league.id, st);
        }
        return st;
      };
      const report: IngestReport["leagues"] = [];

      // Scoreboards first: live scores are the freshest data the app shows, so they get the budget before anything slower-moving.
      for (const league of active) {
        const st = stateOf(league);
        const wide = olderThan(st.wideWindowAt, WIDE_EVERY, now);
        const window = wide
          ? { from: new Date(now.getTime() - WIDE_BACK), to: new Date(now.getTime() + WIDE_AHEAD) }
          : { from: new Date(now.getTime() - NARROW_BACK), to: new Date(now.getTime() + NARROW_AHEAD) };
        st.lastRunAt = startedAt;
        try {
          const snap = await source.scoreboard(league, window, now);
          await repo.saveScoreboard(snap);
          st.lastOkAt = startedAt;
          st.lastError = null;
          st.fixturesSeen = snap.fixtures.length;
          if (wide) st.wideWindowAt = startedAt;
          report.push({ leagueId: league.id, ok: true, fixtures: snap.fixtures.length, teams: snap.teams.length, athletes: snap.athletes.length });
        } catch (err) {
          if (err instanceof BudgetExhausted) break;
          st.lastError = err instanceof Error ? err.message.slice(0, 300) : "unknown error";
          report.push({ leagueId: league.id, ok: false, fixtures: 0, teams: 0, athletes: 0, error: st.lastError });
        }
      }

      const teamLeagues = active.filter((l) => TEAM_SPORTS.has(l.sportId));

      let teamLists = 0;
      for (const league of teamLeagues) {
        const st = stateOf(league);
        if (teamLists >= limits.maxTeamLists || !olderThan(st.teamsAt, TEAMS_EVERY, now)) continue;
        teamLists++;
        try {
          await repo.saveLeagueTeams(league.id, await source.teams(league, now));
          st.teamsAt = startedAt;
        } catch (err) {
          if (err instanceof BudgetExhausted) break;
          st.lastError = `teams: ${err instanceof Error ? err.message.slice(0, 280) : "unknown error"}`;
        }
      }

      let standingsDone = 0;
      for (const league of teamLeagues) {
        const st = stateOf(league);
        if (standingsDone >= limits.maxStandings || !olderThan(st.standingsAt, STANDINGS_EVERY, now)) continue;
        const season = await repo.seasons.current(league.id);
        if (!season) continue;
        standingsDone++;
        try {
          const groups = await source.standings(league, season);
          await repo.saveStandings({ seasonId: season.id, leagueId: league.id, groups, updatedAt: startedAt });
          st.standingsAt = startedAt;
        } catch (err) {
          if (err instanceof BudgetExhausted) break;
          st.lastError = `standings: ${err instanceof Error ? err.message.slice(0, 280) : "unknown error"}`;
        }
      }

      // Rosters walk each league's clubs a few at a time, resuming from a stored cursor, so a full
      // sweep spreads over many runs instead of blowing one run's fetch budget.
      let rosters = 0;
      for (const league of teamLeagues) {
        if (rosters >= limits.maxRosters) break;
        const st = stateOf(league);
        const ids = await repo.teamLeagues.teamIdsForLeague(league.id);
        if (ids.length === 0) continue;
        while (rosters < limits.maxRosters) {
          const idx = st.rosterCursor % ids.length;
          const teamId = ids[idx];
          if (teamId === undefined) break;
          const team = await repo.teams.get(teamId);
          rosters++;
          st.rosterCursor = idx + 1;
          if (!team) continue;
          try {
            await repo.saveRoster(await source.roster(league, team, now));
          } catch (err) {
            if (err instanceof BudgetExhausted) break;
            st.lastError = `roster: ${err instanceof Error ? err.message.slice(0, 280) : "unknown error"}`;
          }
          if (st.rosterCursor >= ids.length) {
            st.rosterCursor = 0;
            break;
          }
        }
      }

      await repo.saveIngestState([...states.values()]);

      return { startedAt, finishedAt: new Date().toISOString(), subrequests: budget.spent, leagues: report };
    },
  };
}
