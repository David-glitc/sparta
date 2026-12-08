import { type Match, type ScoreEvent, type SportKey } from "./types";
import { arrayOf, field, isRecord, pickFields } from "@/lib/json-guards";

interface EspnCompetitor {
  homeAway: "home" | "away";
  score?: string;
  statistics: Array<{ name?: string; displayValue?: string; label?: string }>;
  team: {
    id: string;
    displayName: string;
    shortDisplayName?: string;
    abbreviation?: string;
    logo?: string;
  };
}

interface EspnDetail {
  clock?: { displayValue?: string };
  type?: { text?: string };
  athletesInvolved: Array<{ displayName?: string }>;
  team?: { id?: string };
}

interface EspnEvent {
  id: string;
  date: string;
  name: string;
  status?: {
    displayClock?: string;
    type?: {
      state?: "pre" | "in" | "post";
      shortDetail?: string;
    };
  };
  competitions: Array<{
    venue?: { fullName?: string };
    competitors: EspnCompetitor[];
    details: EspnDetail[];
  }>;
}

// Readers for ESPN's scoreboard JSON. Required fields (ids, names, home/away) drop the item when
// missing; everything else is optional and left out when it has the wrong type.

function readCompetitor(value: unknown): EspnCompetitor | undefined {
  const c = pickFields(value, { homeAway: ["home", "away"], score: "string" });
  const team = pickFields(field(value, "team"), {
    id: "string",
    displayName: "string",
    shortDisplayName: "string",
    abbreviation: "string",
    logo: "string",
  });
  if (!c.homeAway || team.id === undefined || team.displayName === undefined) return undefined;
  return {
    homeAway: c.homeAway,
    score: c.score,
    statistics: arrayOf(field(value, "statistics"), (st) =>
      isRecord(st) ? pickFields(st, { name: "string", displayValue: "string", label: "string" }) : undefined
    ),
    team: { ...team, id: team.id, displayName: team.displayName },
  };
}

function readDetail(value: unknown): EspnDetail | undefined {
  if (!isRecord(value)) return undefined;
  return {
    clock: pickFields(value.clock, { displayValue: "string" }),
    type: pickFields(value.type, { text: "string" }),
    athletesInvolved: arrayOf(value.athletesInvolved, (a) =>
      isRecord(a) ? pickFields(a, { displayName: "string" }) : undefined
    ),
    team: pickFields(value.team, { id: "string" }),
  };
}

function readEspnEvent(value: unknown): EspnEvent | undefined {
  const e = pickFields(value, { id: "string", date: "string", name: "string" });
  if (e.id === undefined || e.date === undefined || e.name === undefined) return undefined;
  const status = field(value, "status");
  return {
    id: e.id,
    date: e.date,
    name: e.name,
    status: isRecord(status)
      ? {
          ...pickFields(status, { displayClock: "string" }),
          type: pickFields(status.type, { state: ["pre", "in", "post"], shortDetail: "string" }),
        }
      : undefined,
    competitions: arrayOf(field(value, "competitions"), (comp) =>
      isRecord(comp)
        ? {
            venue: pickFields(comp.venue, { fullName: "string" }),
            competitors: arrayOf(comp.competitors, readCompetitor),
            details: arrayOf(comp.details, readDetail),
          }
        : undefined
    ),
  };
}

const ESPN_LEAGUES: Array<{
  sport: Exclude<SportKey, "all">;
  league: string;
  slug: string;
  url: string;
}> = [
  {
    sport: "football",
    league: "Premier League",
    slug: "eng.1",
    url: "https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard",
  },
  {
    sport: "football",
    league: "UEFA Champions League",
    slug: "uefa.champions",
    url: "https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/scoreboard",
  },
  {
    sport: "football",
    league: "La Liga",
    slug: "esp.1",
    url: "https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1/scoreboard",
  },
  {
    sport: "football",
    league: "Serie A",
    slug: "ita.1",
    url: "https://site.api.espn.com/apis/site/v2/sports/soccer/ita.1/scoreboard",
  },
  {
    sport: "football",
    league: "Bundesliga",
    slug: "ger.1",
    url: "https://site.api.espn.com/apis/site/v2/sports/soccer/ger.1/scoreboard",
  },
  {
    sport: "football",
    league: "Ligue 1",
    slug: "fra.1",
    url: "https://site.api.espn.com/apis/site/v2/sports/soccer/fra.1/scoreboard",
  },
  {
    sport: "basketball",
    league: "NBA",
    slug: "nba",
    url: "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard",
  },
  {
    sport: "tennis",
    league: "ATP Tour",
    slug: "atp",
    url: "https://site.api.espn.com/apis/site/v2/sports/tennis/atp/scoreboard",
  },
  {
    sport: "motorsport",
    league: "Formula 1",
    slug: "f1",
    url: "https://site.api.espn.com/apis/site/v2/sports/racing/f1/scoreboard",
  },
  {
    sport: "esports",
    league: "UFC",
    slug: "ufc",
    url: "https://site.api.espn.com/apis/site/v2/sports/mma/ufc/scoreboard",
  },
];

export const SEEDED_MATCHES: Match[] = [
  {
    id: "match-ucl-ars-bay",
    providerId: "seed-ucl-1",
    sport: "football",
    league: "UEFA Champions League",
    leagueSlug: "uefa.champions",
    status: "live",
    clock: "67'",
    kickoffAt: new Date(Date.now() - 72 * 60_000).toISOString(),
    venueName: "Emirates Stadium, London",
    home: { id: "ars", name: "Arsenal", shortName: "Arsenal", abbr: "ARS", score: 2 },
    away: { id: "bay", name: "Bayern Munich", shortName: "Bayern", abbr: "FCB", score: 1 },
    stats: {
      homePossession: 54,
      awayPossession: 46,
      homeShots: 13,
      awayShots: 9,
      homeShotsOnTarget: 6,
      awayShotsOnTarget: 4,
      homeXg: 1.94,
      awayXg: 1.18,
    },
    events: [
      {
        id: "ev-3",
        minute: "61'",
        type: "goal",
        team: "home",
        headline: "GOAL! Bukayo Saka (Arsenal)",
        detail: "Curls into the far corner from the edge of the box. Arsenal 2–1.",
        impactBps: 1450,
      },
      {
        id: "ev-2",
        minute: "44'",
        type: "goal",
        team: "away",
        headline: "GOAL! Harry Kane (Bayern)",
        detail: "Clinical penalty conversion before the break. Level at 1–1.",
        impactBps: -1120,
      },
      {
        id: "ev-1",
        minute: "19'",
        type: "goal",
        team: "home",
        headline: "GOAL! Martin Ødegaard (Arsenal)",
        detail: "Low drive from 18 yards. Arsenal lead 1–0.",
        impactBps: 1280,
      },
    ],
    source: "seeded",
  },
  {
    id: "match-epl-che-liv",
    providerId: "seed-epl-2",
    sport: "football",
    league: "Premier League",
    leagueSlug: "eng.1",
    status: "live",
    clock: "38'",
    kickoffAt: new Date(Date.now() - 40 * 60_000).toISOString(),
    venueName: "Stamford Bridge, London",
    home: { id: "che", name: "Chelsea", shortName: "Chelsea", abbr: "CHE", score: 1 },
    away: { id: "liv", name: "Liverpool", shortName: "Liverpool", abbr: "LIV", score: 1 },
    stats: {
      homePossession: 48,
      awayPossession: 52,
      homeShots: 7,
      awayShots: 8,
      homeShotsOnTarget: 3,
      awayShotsOnTarget: 4,
      homeXg: 0.88,
      awayXg: 1.05,
    },
    events: [
      {
        id: "ev-che-2",
        minute: "31'",
        type: "goal",
        team: "away",
        headline: "GOAL! Mohamed Salah (Liverpool)",
        detail: "Counter-attack finish at the near post.",
        impactBps: -940,
      },
      {
        id: "ev-che-1",
        minute: "14'",
        type: "goal",
        team: "home",
        headline: "GOAL! Cole Palmer (Chelsea)",
        detail: "Left-footed curler into the top corner.",
        impactBps: 1050,
      },
    ],
    source: "seeded",
  },
  {
    id: "match-nba-lal-bos",
    providerId: "seed-nba-1",
    sport: "basketball",
    league: "NBA",
    leagueSlug: "nba",
    status: "upcoming",
    clock: "Tipoff in 2h 15m",
    kickoffAt: new Date(Date.now() + 135 * 60_000).toISOString(),
    venueName: "TD Garden, Boston",
    home: { id: "bos", name: "Boston Celtics", shortName: "Celtics", abbr: "BOS", score: null },
    away: { id: "lal", name: "Los Angeles Lakers", shortName: "Lakers", abbr: "LAL", score: null },
    events: [],
    source: "seeded",
  },
  {
    id: "match-laliga-rma-bar",
    providerId: "seed-esp-1",
    sport: "football",
    league: "La Liga",
    leagueSlug: "esp.1",
    status: "upcoming",
    clock: "Kickoff in 5h 30m",
    kickoffAt: new Date(Date.now() + 330 * 60_000).toISOString(),
    venueName: "Santiago Bernabéu, Madrid",
    home: { id: "rma", name: "Real Madrid", shortName: "Real Madrid", abbr: "RMA", score: null },
    away: { id: "bar", name: "FC Barcelona", shortName: "Barcelona", abbr: "BAR", score: null },
    events: [],
    source: "seeded",
  },
  {
    id: "match-f1-night-gp",
    providerId: "seed-f1-1",
    sport: "motorsport",
    league: "Formula 1 · Night GP",
    leagueSlug: "f1",
    status: "final",
    clock: "Yesterday · Final",
    kickoffAt: new Date(Date.now() - 26 * 3600_000).toISOString(),
    venueName: "Marina Bay Street Circuit",
    home: { id: "fer", name: "Scuderia Ferrari", shortName: "Scuderia Ferrari", abbr: "FER", score: 1 },
    away: { id: "rbr", name: "Red Bull Racing", shortName: "Red Bull Racing", abbr: "RBR", score: 2 },
    events: [
      {
        id: "ev-f1-1",
        minute: "Lap 58",
        type: "fulltime",
        team: "home",
        headline: "Ferrari P1 finish — undercut on Lap 42 sealed a 2.1s win.",
      },
    ],
    source: "seeded",
  },
  {
    id: "match-atp-alc-sin",
    providerId: "seed-atp-1",
    sport: "tennis",
    league: "ATP Masters 1000",
    leagueSlug: "atp",
    status: "final",
    clock: "2d ago · Final",
    kickoffAt: new Date(Date.now() - 48 * 3600_000).toISOString(),
    venueName: "Centre Court",
    home: { id: "alc", name: "Carlos Alcaraz", shortName: "Carlos Alcaraz", abbr: "ALC", score: 2 },
    away: { id: "sin", name: "Jannik Sinner", shortName: "Jannik Sinner", abbr: "SIN", score: 1 },
    events: [
      {
        id: "ev-atp-1",
        minute: "Set 3",
        type: "fulltime",
        team: "home",
        headline: "Alcaraz saved 3 break points to close 6-4, 4-6, 7-5.",
      },
    ],
    source: "seeded",
  },
  {
    id: "match-ufc-top-vol",
    providerId: "seed-ufc-1",
    sport: "esports",
    league: "UFC Main Event",
    leagueSlug: "ufc",
    status: "upcoming",
    clock: "In 2d · Main Card",
    kickoffAt: new Date(Date.now() + 48 * 3600_000).toISOString(),
    venueName: "T-Mobile Arena, Las Vegas",
    home: { id: "top", name: "Ilia Topuria", shortName: "Ilia Topuria", abbr: "TOP", score: null },
    away: { id: "vol", name: "Alexander Volkanovski", shortName: "Volkanovski", abbr: "VOL", score: null },
    events: [],
    source: "seeded",
  },
];

function mapEspnEvent(
  ev: EspnEvent,
  sport: Exclude<SportKey, "all">,
  league: string,
  leagueSlug: string
): Match | null {
  const comp = ev.competitions[0];
  const competitors = comp?.competitors;
  if (!competitors || competitors.length < 2) return null;

  const homeC = competitors.find((c) => c.homeAway === "home") ?? competitors[0];
  const awayC = competitors.find((c) => c.homeAway === "away") ?? competitors[1];
  if (!homeC || !awayC) return null;

  const state = ev.status?.type?.state;
  const status: Match["status"] =
    state === "in" ? "live" : state === "post" ? "final" : "upcoming";

  const clock =
    ev.status?.type?.shortDetail ||
    ev.status?.displayClock ||
    (status === "upcoming" ? "Scheduled" : status === "final" ? "FT" : "LIVE");

  const events = comp.details.slice(-6).reverse().map((d, idx): ScoreEvent => {
    const typeText = (d.type?.text || "").toLowerCase();
    const isGoal = typeText.includes("goal") || typeText.includes("penalty");
    const isRed = typeText.includes("red");
    const isYellow = typeText.includes("yellow");
    const athlete = d.athletesInvolved[0]?.displayName;
    const teamSide: "home" | "away" | "neutral" =
      d.team?.id === homeC.team.id
        ? "home"
        : d.team?.id === awayC.team.id
          ? "away"
          : "neutral";

    return {
      id: `${ev.id}-det-${idx}`,
      minute: d.clock?.displayValue || "",
      type: isGoal ? "goal" : isRed ? "red_card" : isYellow ? "yellow_card" : "point",
      team: teamSide,
      headline: `${d.type?.text || "Match Event"}${athlete ? ` — ${athlete}` : ""}`,
    };
  });

  const statNum = (c: EspnCompetitor, names: string[]): number | undefined => {
    const found = c.statistics.find((s) =>
      names.includes((s.name || "").toLowerCase())
    );
    if (!found?.displayValue) return undefined;
    const n = Number(found.displayValue.replace(/[^0-9.]/g, ""));
    return Number.isFinite(n) ? n : undefined;
  };

  const homePoss = statNum(homeC, ["possessionpct", "possession"]);
  const awayPoss = statNum(awayC, ["possessionpct", "possession"]);
  const homeShots = statNum(homeC, ["totalshots", "shots"]);
  const awayShots = statNum(awayC, ["totalshots", "shots"]);
  const homeSot = statNum(homeC, ["shotsontarget", "shotsongoal"]);
  const awaySot = statNum(awayC, ["shotsontarget", "shotsongoal"]);
  const hasStats =
    homePoss !== undefined ||
    homeShots !== undefined ||
    homeSot !== undefined;

  return {
    id: `espn-${leagueSlug}-${ev.id}`,
    providerId: ev.id,
    sport,
    league,
    leagueSlug,
    status,
    clock,
    kickoffAt: ev.date,
    venueName: comp.venue?.fullName,
    home: {
      id: homeC.team.id,
      name: homeC.team.displayName,
      shortName: homeC.team.shortDisplayName || homeC.team.displayName,
      abbr: homeC.team.abbreviation || homeC.team.displayName.slice(0, 3).toUpperCase(),
      score: status === "upcoming" ? null : Number(homeC.score ?? 0),
      logo: homeC.team.logo,
    },
    away: {
      id: awayC.team.id,
      name: awayC.team.displayName,
      shortName: awayC.team.shortDisplayName || awayC.team.displayName,
      abbr: awayC.team.abbreviation || awayC.team.displayName.slice(0, 3).toUpperCase(),
      score: status === "upcoming" ? null : Number(awayC.score ?? 0),
      logo: awayC.team.logo,
    },
    events,
    ...(hasStats
      ? {
          stats: {
            homePossession: homePoss,
            awayPossession: awayPoss,
            homeShots,
            awayShots,
            homeShotsOnTarget: homeSot,
            awayShotsOnTarget: awaySot,
          },
        }
      : {}),
    source: "espn-live",
  };
}

let cachedMatches: { at: number; data: Match[] } | null = null;

export async function fetchLiveSportsMatches(): Promise<Match[]> {
  if (cachedMatches && Date.now() - cachedMatches.at < 30_000) {
    return cachedMatches.data;
  }

  const results = await Promise.all(
    ESPN_LEAGUES.map(async (cfg) => {
      try {
        const res = await fetch(cfg.url, {
          next: { revalidate: 30 },
          signal: AbortSignal.timeout(4500),
        });
        if (!res.ok) return [];
        return arrayOf(field(await res.json(), "events"), readEspnEvent)
          .slice(0, 10)
          .map((e) => mapEspnEvent(e, cfg.sport, cfg.league, cfg.slug))
          .filter((m): m is Match => m !== null);
      } catch {
        return [];
      }
    })
  );

  const liveFetched = results.flat();
  // Pure live ESPN fixtures only — never mix fake seeded matches when live ESPN data is available
  const combined = liveFetched.length > 0 ? liveFetched : [];

  // Sort: live first, then upcoming, then final
  const order = { live: 0, upcoming: 1, final: 2 };
  combined.sort((a, b) => order[a.status] - order[b.status]);

  cachedMatches = { at: Date.now(), data: combined };
  return combined;
}
