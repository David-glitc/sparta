import { findClubAsset } from "@/lib/sports-assets";
import {
  type Athlete,
  type Competitor,
  type FixtureEvent,
  type FixtureStatus,
  type FixtureWrite,
  type League,
  type OracleVerifier,
  type ScoreboardSnapshot,
  type Season,
  type StandingsGroup,
  type Team,
} from "./model";
import { BudgetExhausted, type FetchBudget, type SportsProvider } from "./provider";
import { type Reader, arrayOf, field, isRecord, pickFields } from "@/lib/json-guards";

interface EspnTeam {
  id: string;
  abbreviation?: string;
  displayName: string;
  shortDisplayName?: string;
  color?: string;
  alternateColor?: string;
  logo?: string;
  logos?: Array<{ href?: string }>;
}

interface EspnAthlete {
  id?: string;
  fullName?: string;
  displayName?: string;
  shortName?: string;
  jersey?: string;
  position?: { abbreviation?: string; displayName?: string };
  headshot?: { href?: string };
  flag?: { alt?: string; href?: string };
  citizenship?: string;
}

interface EspnCompetitor {
  id: string;
  homeAway?: "home" | "away";
  winner?: boolean;
  score?: string | { displayValue?: string } | null;
  order?: number;
  team?: EspnTeam;
  athlete?: EspnAthlete;
  statistics?: Array<{ name?: string; displayValue?: string }>;
  linescores?: Array<{ value?: number }>;
}

interface EspnStatus {
  period?: number;
  type?: { state?: "pre" | "in" | "post"; name?: string; shortDetail?: string };
}

interface EspnCompetition {
  id: string;
  date?: string;
  venue?: { fullName?: string; address?: { city?: string } };
  status?: EspnStatus;
  type?: { abbreviation?: string; text?: string };
  competitors?: EspnCompetitor[];
  details?: Array<{
    clock?: { displayValue?: string };
    type?: { text?: string };
    team?: { id?: string };
    athletesInvolved?: Array<{ displayName?: string }>;
  }>;
}

interface EspnEvent {
  id: string;
  date: string;
  name: string;
  shortName?: string;
  status?: EspnStatus;
  competitions?: EspnCompetition[];
  groupings?: Array<{ grouping?: { displayName?: string }; competitions?: EspnCompetition[] }>;
}

interface EspnScoreboard {
  leagues?: Array<{
    season?: { year?: number; displayName?: string; startDate?: string; endDate?: string };
    logos?: Array<{ href?: string }>;
  }>;
  events?: EspnEvent[];
}

interface EspnStandingsNode {
  name?: string;
  standings?: {
    entries?: Array<{
      team?: EspnTeam;
      stats?: Array<{ name?: string; abbreviation?: string; displayValue?: string; value?: number }>;
    }>;
  };
  children?: EspnStandingsNode[];
}

// Readers for ESPN's JSON. A team, competitor, competition or event without its id (and name, where
// the type needs one) is dropped; every other field is optional and left out when it has the wrong type.

function readHref(value: unknown): { href?: string } | undefined {
  return isRecord(value) ? pickFields(value, { href: "string" }) : undefined;
}

function readTeam(value: unknown): EspnTeam | undefined {
  const t = pickFields(value, {
    id: "string",
    abbreviation: "string",
    displayName: "string",
    shortDisplayName: "string",
    color: "string",
    alternateColor: "string",
    logo: "string",
  });
  if (t.id === undefined || t.displayName === undefined) return undefined;
  return { ...t, id: t.id, displayName: t.displayName, logos: arrayOf(field(value, "logos"), readHref) };
}

function readAthlete(value: unknown): EspnAthlete | undefined {
  if (!isRecord(value)) return undefined;
  return {
    ...pickFields(value, {
      id: "string",
      fullName: "string",
      displayName: "string",
      shortName: "string",
      jersey: "string",
      citizenship: "string",
    }),
    position: pickFields(value.position, { abbreviation: "string", displayName: "string" }),
    headshot: pickFields(value.headshot, { href: "string" }),
    flag: pickFields(value.flag, { alt: "string", href: "string" }),
  };
}

function readScore(value: unknown): EspnCompetitor["score"] {
  if (typeof value === "string" || value === null) return value;
  return isRecord(value) ? pickFields(value, { displayValue: "string" }) : undefined;
}

function readCompetitor(value: unknown): EspnCompetitor | undefined {
  if (!isRecord(value) || typeof value.id !== "string") return undefined;
  return {
    id: value.id,
    ...pickFields(value, { homeAway: ["home", "away"], winner: "boolean", order: "number" }),
    score: readScore(value.score),
    team: readTeam(value.team),
    athlete: readAthlete(value.athlete),
    statistics: arrayOf(value.statistics, (st) =>
      isRecord(st) ? pickFields(st, { name: "string", displayValue: "string" }) : undefined
    ),
    linescores: arrayOf(value.linescores, (l) => (isRecord(l) ? pickFields(l, { value: "number" }) : undefined)),
  };
}

function readStatus(value: unknown): EspnStatus | undefined {
  if (!isRecord(value)) return undefined;
  return {
    ...pickFields(value, { period: "number" }),
    type: pickFields(value.type, { state: ["pre", "in", "post"], name: "string", shortDetail: "string" }),
  };
}

function readCompetition(value: unknown): EspnCompetition | undefined {
  if (!isRecord(value) || typeof value.id !== "string") return undefined;
  return {
    id: value.id,
    ...pickFields(value, { date: "string" }),
    venue: isRecord(value.venue)
      ? { ...pickFields(value.venue, { fullName: "string" }), address: pickFields(value.venue.address, { city: "string" }) }
      : undefined,
    status: readStatus(value.status),
    type: pickFields(value.type, { abbreviation: "string", text: "string" }),
    competitors: arrayOf(value.competitors, readCompetitor),
    details: arrayOf(value.details, (d) =>
      isRecord(d)
        ? {
            clock: pickFields(d.clock, { displayValue: "string" }),
            type: pickFields(d.type, { text: "string" }),
            team: pickFields(d.team, { id: "string" }),
            athletesInvolved: arrayOf(d.athletesInvolved, (a) =>
              isRecord(a) ? pickFields(a, { displayName: "string" }) : undefined
            ),
          }
        : undefined
    ),
  };
}

function readEvent(value: unknown): EspnEvent | undefined {
  const e = pickFields(value, { id: "string", date: "string", name: "string", shortName: "string" });
  if (e.id === undefined || e.date === undefined || e.name === undefined) return undefined;
  return {
    ...e,
    id: e.id,
    date: e.date,
    name: e.name,
    status: readStatus(field(value, "status")),
    competitions: arrayOf(field(value, "competitions"), readCompetition),
    groupings: arrayOf(field(value, "groupings"), (g) =>
      isRecord(g)
        ? {
            grouping: pickFields(g.grouping, { displayName: "string" }),
            competitions: arrayOf(g.competitions, readCompetition),
          }
        : undefined
    ),
  };
}

function readScoreboard(value: unknown): EspnScoreboard | undefined {
  if (!isRecord(value)) return undefined;
  return {
    leagues: arrayOf(value.leagues, (l) =>
      isRecord(l)
        ? {
            season: pickFields(l.season, {
              year: "number",
              displayName: "string",
              startDate: "string",
              endDate: "string",
            }),
            logos: arrayOf(l.logos, readHref),
          }
        : undefined
    ),
    events: arrayOf(value.events, readEvent),
  };
}

function readStandingsNode(value: unknown): EspnStandingsNode | undefined {
  if (!isRecord(value)) return undefined;
  const standings = value.standings;
  return {
    ...pickFields(value, { name: "string" }),
    standings: isRecord(standings)
      ? {
          entries: arrayOf(standings.entries, (entry) =>
            isRecord(entry)
              ? {
                  team: readTeam(entry.team),
                  stats: arrayOf(entry.stats, (st) =>
                    isRecord(st)
                      ? pickFields(st, { name: "string", abbreviation: "string", displayValue: "string", value: "number" })
                      : undefined
                  ),
                }
              : undefined
          ),
        }
      : undefined,
    children: arrayOf(value.children, readStandingsNode),
  };
}

/** /teams: the league's teams. */
function readTeamList(value: unknown): EspnTeam[] | undefined {
  const teams = field(value, "sports", "0", "leagues", "0", "teams");
  if (!Array.isArray(teams)) return isRecord(value) ? [] : undefined;
  return arrayOf(teams, (t) => readTeam(field(t, "team")));
}

/** /roster: athletes, either flat or grouped by position under `items`. */
function readRoster(value: unknown): { athletes: Array<EspnAthlete | { items: EspnAthlete[] }> } | undefined {
  if (!isRecord(value)) return undefined;
  return {
    athletes: arrayOf(value.athletes, (a): EspnAthlete | { items: EspnAthlete[] } | undefined =>
      isRecord(a) && Array.isArray(a.items) ? { items: arrayOf(a.items, readAthlete) } : readAthlete(a)
    ),
  };
}

const SPORT_FOR_CLUB_ASSETS: Record<string, string> = { football: "football", basketball: "basketball" };
const MAX_FIELD = 60;
const MAX_EVENTS = 40;

function providerSport(league: League): string {
  return (league.providerPath ?? "").split("/")[0] ?? "";
}

function hex(raw: string | undefined, fallback: string): string {
  if (!raw || !/^[0-9a-f]{6}$/i.test(raw)) return fallback;

  return `#${raw.toUpperCase()}`;
}

function ymd(d: Date): string {
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

export function teamId(league: League, providerTeamId: string): string {
  return `${providerSport(league)}:${providerTeamId}`;
}

export function mapTeam(league: League, t: EspnTeam, now: Date): Team {
  const code = (t.abbreviation || t.displayName.slice(0, 3)).toUpperCase();
  const curated = findClubAsset(code);
  const c1 = hex(t.color, "#334155");
  const c2 = hex(t.alternateColor, "#FFFFFF");
  const colors: [string, string, string] =
    curated && SPORT_FOR_CLUB_ASSETS[league.sportId] === curated.sport ? curated.colors : [c1, c2, c1];

  return {
    id: teamId(league, t.id),
    sportId: league.sportId,
    providerId: t.id,
    code,
    name: t.displayName,
    shortName: t.shortDisplayName || t.displayName,
    colors,
    logoUrl: t.logo || t.logos?.[0]?.href || null,
    updatedAt: now.toISOString(),
  };
}

function mapAthlete(league: League, a: EspnAthlete, fallbackId: string, team: string | null, now: Date): Athlete | null {
  const name = a.fullName || a.displayName;
  if (!name) return null;
  const pid = a.id || fallbackId;

  return {
    id: `${providerSport(league)}:${pid}`,
    sportId: league.sportId,
    providerId: pid,
    teamId: team,
    fullName: name,
    shortName: a.shortName || a.displayName || name,
    position: a.position?.abbreviation || a.position?.displayName || null,
    jersey: a.jersey || null,
    country: a.flag?.alt || a.citizenship || null,
    headshotUrl: a.headshot?.href || null,
    updatedAt: now.toISOString(),
  };
}

function mapStatus(s: EspnStatus | undefined): FixtureStatus {
  const name = s?.type?.name ?? "";
  if (/POSTPONED|CANCELED|CANCELLED|SUSPENDED|DELAYED/.test(name)) return "postponed";
  if (s?.type?.state === "in") return "live";
  if (s?.type?.state === "post") return "final";

  return "upcoming";
}

function scoreOf(c: EspnCompetitor): string | null {
  if (typeof c.score === "string" && c.score !== "") return c.score;
  if (typeof c.score === "object" && c.score?.displayValue) return c.score.displayValue;
  if (c.linescores?.length) return c.linescores.map((l) => l.value ?? 0).join(" ");

  return null;
}

function mapCompetitor(league: League, c: EspnCompetitor, side: Competitor["side"]): Competitor {
  if (c.team) {
    return {
      id: teamId(league, c.team.id),
      kind: "team",
      side,
      name: c.team.displayName,
      shortName: c.team.shortDisplayName || c.team.displayName,
      code: (c.team.abbreviation || c.team.displayName.slice(0, 3)).toUpperCase(),
      score: scoreOf(c),
      order: c.order ?? null,
      winner: c.winner ?? null,
      imageUrl: c.team.logo || null,
    };
  }
  const name = c.athlete?.displayName || c.athlete?.fullName || "TBD";

  return {
    id: `${providerSport(league)}:${c.athlete?.id || c.id}`,
    kind: "athlete",
    side,
    name,
    shortName: c.athlete?.shortName || name,
    code: name.split(" ").pop()?.slice(0, 3).toUpperCase() || "TBD",
    score: scoreOf(c),
    order: c.order ?? null,
    winner: c.winner ?? null,
    imageUrl: c.athlete?.headshot?.href || c.athlete?.flag?.href || null,
  };
}

function sideOf(c: EspnCompetitor, index: number, headToHead: boolean): Competitor["side"] {
  if (c.homeAway) return c.homeAway;
  if (!headToHead) return null;

  return index === 0 ? "home" : "away";
}

function outcomeOf(status: FixtureStatus, competitors: Competitor[]): string | null {
  if (status !== "final") return null;
  const winner = competitors.find((c) => c.winner) ?? competitors.find((c) => c.order === 1 && competitors.length > 2);
  if (winner) return winner.side ?? winner.name;
  const [home, away] = [competitors.find((c) => c.side === "home"), competitors.find((c) => c.side === "away")];
  if (home?.score != null && away?.score != null && home.score === away.score) return "draw";

  return null;
}

function statsOf(competitors: EspnCompetitor[]): FixtureWrite["stats"] {
  const out: Record<string, Record<string, string>> = {};
  for (const c of competitors) {
    if (!c.homeAway) continue;
    for (const s of c.statistics ?? []) {
      if (!s.name || s.displayValue === undefined) continue;
      out[s.name] = { ...out[s.name], [c.homeAway]: s.displayValue };
    }
  }

  return Object.keys(out).length ? out : null;
}

function eventsOf(comp: EspnCompetition, homeProviderId: string | undefined, awayProviderId: string | undefined): FixtureEvent[] {
  return (comp.details ?? []).slice(-MAX_EVENTS).map((d) => {
    const who = d.athletesInvolved?.[0]?.displayName;
    const type = d.type?.text || "Event";

    return {
      clock: d.clock?.displayValue || "",
      type,
      side: d.team?.id === homeProviderId ? "home" : d.team?.id === awayProviderId ? "away" : null,
      text: who ? `${type} — ${who}` : type,
    };
  });
}

function competitionsOf(ev: EspnEvent): Array<{ comp: EspnCompetition; label: string | null }> {
  const comps = ev.competitions;
  if (comps?.length) {
    return comps.map((comp) => ({ comp, label: comps.length > 1 ? comp.type?.text || comp.type?.abbreviation || null : null }));
  }

  return (ev.groupings ?? []).flatMap((g) => (g.competitions ?? []).map((comp) => ({ comp, label: g.grouping?.displayName ?? null })));
}

export function mapScoreboard(league: League, json: EspnScoreboard, now: Date): ScoreboardSnapshot {
  const nowIso = now.toISOString();
  const s = json.leagues?.[0]?.season;
  const season: Season | null = s?.year
    ? {
        id: `${league.id}:${s.year}`,
        leagueId: league.id,
        year: s.year,
        label: s.displayName || String(s.year),
        startsAt: s.startDate ?? null,
        endsAt: s.endDate ?? null,
        isCurrent: true,
        logoUrl: json.leagues?.[0]?.logos?.[0]?.href ?? null,
        updatedAt: nowIso,
      }
    : null;

  const teams = new Map<string, Team>();
  const athletes = new Map<string, Athlete>();
  const fixtures: FixtureWrite[] = [];
  const verifiers: OracleVerifier[] = [];

  for (const ev of json.events ?? []) {
    for (const { comp, label } of competitionsOf(ev)) {
      const raw = (comp.competitors ?? []).slice(0, MAX_FIELD);
      if (raw.length === 0) continue;
      const headToHead = raw.length === 2;
      const competitors = raw.map((c, i) => mapCompetitor(league, c, sideOf(c, i, headToHead)));

      for (const c of raw) {
        if (c.team) {
          const t = mapTeam(league, c.team, now);
          teams.set(t.id, t);
          continue;
        }
        if (c.athlete) {
          const a = mapAthlete(league, c.athlete, c.id, null, now);
          if (a) athletes.set(a.id, a);
        }
      }

      const status = mapStatus(comp.status ?? ev.status);
      const st = comp.status ?? ev.status;
      const home = raw.find((c, i) => sideOf(c, i, headToHead) === "home");
      const away = raw.find((c, i) => sideOf(c, i, headToHead) === "away");
      const homeC = competitors.find((c) => c.side === "home");
      const awayC = competitors.find((c) => c.side === "away");
      const fixtureId = `${league.id}:${comp.id}`;
      const name = headToHead && homeC && awayC ? `${awayC.name} at ${homeC.name}` : ev.name;

      fixtures.push({
        id: fixtureId,
        providerId: comp.id,
        sportId: league.sportId,
        leagueId: league.id,
        seasonId: season?.id ?? null,
        name: label ? `${name} · ${label}` : name,
        status,
        clock: status === "upcoming" ? null : st?.type?.shortDetail ?? null,
        period: st?.period ?? null,
        kickoffAt: new Date(comp.date || ev.date).toISOString(),
        venueName: comp.venue?.fullName ?? null,
        venueCity: comp.venue?.address?.city ?? null,
        homeTeamId: home?.team ? teamId(league, home.team.id) : null,
        awayTeamId: away?.team ? teamId(league, away.team.id) : null,
        homeScore: status === "upcoming" ? null : homeC?.score ?? null,
        awayScore: status === "upcoming" ? null : awayC?.score ?? null,
        competitors,
        stats: statsOf(raw),
        events: eventsOf(comp, home?.team?.id ?? home?.id, away?.team?.id ?? away?.id),
        updatedAt: nowIso,
      });

      const outcome = outcomeOf(status, competitors);
      verifiers.push({
        fixtureId,
        officialSourceName: league.officialSourceName,
        officialSourceUrl: league.officialSourceUrl,
        chainlinkFeedId: null,
        disputeWindowSecs: league.disputeWindowSecs,
        settlementStatus: status === "postponed" ? "void" : status === "final" ? "resulted" : "open",
        outcome,
        resultAt: status === "final" ? nowIso : null,
        updatedAt: nowIso,
      });
    }
  }

  return { league, season, teams: [...teams.values()], athletes: [...athletes.values()], fixtures, verifiers };
}

export function mapRoster(league: League, team: Team, json: { athletes?: Array<EspnAthlete | { items?: EspnAthlete[] }> }, now: Date): Athlete[] {
  const flat = (json.athletes ?? []).flatMap((a) => ("items" in a && Array.isArray(a.items) ? a.items : [a as EspnAthlete]));

  return flat
    .map((a) => mapAthlete(league, a, a.id ?? "", team.id, now))
    .filter((a): a is Athlete => a !== null && a.providerId !== "");
}

export function mapStandings(league: League, json: EspnStandingsNode): StandingsGroup[] {
  const groups: StandingsGroup[] = [];
  const visit = (node: EspnStandingsNode, fallbackName: string) => {
    const entries = node.standings?.entries ?? [];
    if (entries.length) {
      const rows = entries
        .filter((e): e is typeof e & { team: EspnTeam } => e.team !== undefined)
        .map((e, i) => {
          const stats: Record<string, string> = {};
          for (const s of e.stats ?? []) {
            const key = s.abbreviation || s.name;
            if (key && s.displayValue !== undefined) stats[key] = s.displayValue;
          }
          const rankStat = e.stats?.find((s) => s.name === "rank" || s.name === "playoffSeed")?.value;

          return {
            rank: typeof rankStat === "number" && rankStat > 0 ? rankStat : i + 1,
            teamId: teamId(league, e.team.id),
            teamName: e.team.displayName,
            teamCode: (e.team.abbreviation || e.team.displayName.slice(0, 3)).toUpperCase(),
            logoUrl: e.team.logos?.[0]?.href ?? null,
            stats,
          };
        })
        .sort((a, b) => a.rank - b.rank);
      groups.push({ name: node.name || fallbackName, rows });
    }
    for (const child of node.children ?? []) visit(child, child.name || fallbackName);
  };
  visit(json, league.name);

  return groups;
}

export function newEspnProvider(baseUrl: string, budget: FetchBudget): SportsProvider {
  const get = async <T>(url: string, read: Reader<T>): Promise<T> => {
    if (!budget.take()) throw new BudgetExhausted();
    const res = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`espn ${res.status} ${new URL(url).pathname}`);
    const body = read(await res.json());
    if (body === undefined) throw new Error(`espn returned an unexpected body for ${new URL(url).pathname}`);

    return body;
  };

  return {
    async scoreboard(league, window, now) {
      const url = `${baseUrl}/site/v2/sports/${league.providerPath}/scoreboard?limit=300&dates=${ymd(window.from)}-${ymd(window.to)}`;

      return mapScoreboard(league, await get(url, readScoreboard), now);
    },
    async teams(league, now) {
      const teams = await get(`${baseUrl}/site/v2/sports/${league.providerPath}/teams?limit=500`, readTeamList);

      return teams.map((t) => mapTeam(league, t, now));
    },
    async roster(league, team, now) {
      const json = await get(`${baseUrl}/site/v2/sports/${league.providerPath}/teams/${team.providerId}/roster`, readRoster);

      return mapRoster(league, team, json, now);
    },
    async standings(league, season) {
      const json = await get(`${baseUrl}/v2/sports/${league.providerPath}/standings?season=${season.year}`, readStandingsNode);

      return mapStandings(league, json);
    },
  };
}
