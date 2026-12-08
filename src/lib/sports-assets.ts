import { type SportKey } from "./types";

/**
 * SPARTA Club & Athlete Asset Library
 * Every club is represented by its authentic 3-color circular flag (e.g. Man City: Sky / White / Sky + MCI)
 * plus full star player rosters, official oracle sources, and Top 5 live sports seasons.
 */

export interface ClubAsset {
  code: string;
  name: string;
  shortName: string;
  sport: Exclude<SportKey, "all">;
  league: string;
  colors: [string, string, string]; // 3-color circular flag bands
  /** Official crest on the ESPN CDN, checked by eye. Only clubs have one; athletes and F1 teams do not. */
  logo?: string;
  stars: string[];
}

export const CLUB_ASSETS: Record<string, ClubAsset> = {
  // Football
  MCI: {
    code: "MCI",
    logo: "https://a.espncdn.com/i/teamlogos/soccer/500/382.png",
    name: "Manchester City",
    shortName: "Man City",
    sport: "football",
    league: "Premier League",
    colors: ["#6CABDD", "#FFFFFF", "#6CABDD"],
    stars: ["Erling Haaland", "Phil Foden", "Rodri"],
  },
  ARS: {
    code: "ARS",
    logo: "https://a.espncdn.com/i/teamlogos/soccer/500/359.png",
    name: "Arsenal",
    shortName: "Arsenal",
    sport: "football",
    league: "UEFA Champions League",
    colors: ["#EF0107", "#FFFFFF", "#D4AF37"],
    stars: ["Bukayo Saka", "Martin Ødegaard", "Declan Rice"],
  },
  FCB: {
    code: "FCB",
    logo: "https://a.espncdn.com/i/teamlogos/soccer/500/132.png",
    name: "Bayern Munich",
    shortName: "Bayern",
    sport: "football",
    league: "UEFA Champions League",
    colors: ["#DC052D", "#FFFFFF", "#0066B2"],
    stars: ["Harry Kane", "Jamal Musiala", "Joshua Kimmich"],
  },
  CHE: {
    code: "CHE",
    logo: "https://a.espncdn.com/i/teamlogos/soccer/500/363.png",
    name: "Chelsea",
    shortName: "Chelsea",
    sport: "football",
    league: "Premier League",
    colors: ["#034694", "#FFFFFF", "#DBA111"],
    stars: ["Cole Palmer", "Enzo Fernández", "Moisés Caicedo"],
  },
  LIV: {
    code: "LIV",
    logo: "https://a.espncdn.com/i/teamlogos/soccer/500/364.png",
    name: "Liverpool",
    shortName: "Liverpool",
    sport: "football",
    league: "Premier League",
    colors: ["#C8102E", "#FFFFFF", "#00B2A9"],
    stars: ["Mohamed Salah", "Virgil van Dijk", "Alexis Mac Allister"],
  },
  RMA: {
    code: "RMA",
    logo: "https://a.espncdn.com/i/teamlogos/soccer/500/86.png",
    name: "Real Madrid",
    shortName: "Real Madrid",
    sport: "football",
    league: "La Liga",
    colors: ["#FFFFFF", "#FEBE10", "#00529F"],
    stars: ["Kylian Mbappé", "Vinícius Júnior", "Jude Bellingham"],
  },
  BAR: {
    code: "BAR",
    logo: "https://a.espncdn.com/i/teamlogos/soccer/500/83.png",
    name: "FC Barcelona",
    shortName: "Barcelona",
    sport: "football",
    league: "La Liga",
    colors: ["#004D98", "#A50044", "#EDBB00"],
    stars: ["Lamine Yamal", "Pedri", "Robert Lewandowski"],
  },
  // Basketball
  BOS: {
    code: "BOS",
    logo: "https://a.espncdn.com/i/teamlogos/nba/500/bos.png",
    name: "Boston Celtics",
    shortName: "Celtics",
    sport: "basketball",
    league: "NBA",
    colors: ["#007A33", "#FFFFFF", "#BA9653"],
    stars: ["Jayson Tatum", "Jaylen Brown", "Derrick White"],
  },
  LAL: {
    code: "LAL",
    logo: "https://a.espncdn.com/i/teamlogos/nba/500/lal.png",
    name: "Los Angeles Lakers",
    shortName: "Lakers",
    sport: "basketball",
    league: "NBA",
    colors: ["#552583", "#FDB927", "#FFFFFF"],
    stars: ["LeBron James", "Anthony Davis", "Austin Reaves"],
  },
  // Tennis
  ALC: {
    code: "ALC",
    name: "Carlos Alcaraz",
    shortName: "C. Alcaraz",
    sport: "tennis",
    league: "ATP Tour",
    colors: ["#AA151B", "#F1BF00", "#AA151B"],
    stars: ["Carlos Alcaraz"],
  },
  SIN: {
    code: "SIN",
    name: "Jannik Sinner",
    shortName: "J. Sinner",
    sport: "tennis",
    league: "ATP Tour",
    colors: ["#009246", "#FFFFFF", "#CE2B37"],
    stars: ["Jannik Sinner"],
  },
  // Motorsport (F1)
  RBR: {
    code: "RBR",
    name: "Red Bull Racing",
    shortName: "Red Bull",
    sport: "motorsport",
    league: "Formula 1",
    colors: ["#0600EF", "#DC0000", "#FFD300"],
    stars: ["Max Verstappen", "Liam Lawson"],
  },
  FER: {
    code: "FER",
    name: "Scuderia Ferrari",
    shortName: "Ferrari",
    sport: "motorsport",
    league: "Formula 1",
    colors: ["#DC0000", "#FFF200", "#111111"],
    stars: ["Lewis Hamilton", "Charles Leclerc"],
  },
  // Combat / UFC (mapped under esports/combat slot or general)
  TOP: {
    code: "TOP",
    name: "Ilia Topuria",
    shortName: "I. Topuria",
    sport: "esports",
    league: "UFC 323",
    colors: ["#D91E2A", "#FFFFFF", "#111827"],
    stars: ["Ilia Topuria"],
  },
  VOL: {
    code: "VOL",
    name: "Alexander Volkanovski",
    shortName: "A. Volkanovski",
    sport: "esports",
    league: "UFC 323",
    colors: ["#002B7F", "#FFD700", "#FFFFFF"],
    stars: ["Alexander Volkanovski"],
  },
};

/** The curated asset for an exact club code, or undefined when we have none. */
export function findClubAsset(code: string): ClubAsset | undefined {
  return Object.hasOwn(CLUB_ASSETS, code) ? CLUB_ASSETS[code] : undefined;
}

export function getClubAsset(codeOrName: string): ClubAsset {
  const upper = codeOrName.trim().toUpperCase();
  const exact = findClubAsset(upper);
  if (exact) return exact;
  const byName = Object.values(CLUB_ASSETS).find(
    (c) =>
      c.name.toLowerCase().includes(codeOrName.toLowerCase()) ||
      c.shortName.toLowerCase().includes(codeOrName.toLowerCase())
  );
  if (byName) return byName;
  // Deterministic crisp 3-color fallback for any live ESPN club not in the curated map
  return {
    code: upper.slice(0, 3) || "CLB",
    name: codeOrName,
    shortName: codeOrName,
    sport: "football",
    league: "Live Fixture",
    colors: ["#2563EB", "#FFFFFF", "#0F172A"],
    stars: [],
  };
}

export interface SeasonPastMatch {
  id: string;
  date: string;
  homeCode: string;
  awayCode: string;
  score: string;
  summary: string;
  oracleSource: string;
  resolvedOutcome: string;
}

export interface SeasonBanner {
  id: string;
  title: string;
  subtitle: string;
  sport: Exclude<SportKey, "all">;
  sportLabel: string;
  accentFrom: string;
  accentTo: string;
  status: "LIVE NOW" | "ONGOING SEASON" | "FINALE WEEK";
  volumeLabel: string;
  oracleFeed: string;
  featuredClubs: string[];
  pastMatches: SeasonPastMatch[];
}

export const LIVE_SEASONS: SeasonBanner[] = [
  {
    id: "season-ucl",
    title: "UEFA Champions League",
    subtitle: "Matchday 5 · Knockout Race",
    sport: "football",
    sportLabel: "Football",
    accentFrom: "#1D4ED8",
    accentTo: "#0F172A",
    status: "LIVE NOW",
    volumeLabel: "$4.8M live vol",
    oracleFeed: "UEFA Official Match Sheet · Chainlink CRE",
    featuredClubs: ["ARS", "FCB", "MCI", "RMA", "BAR"],
    pastMatches: [
      {
        id: "past-ucl-1",
        date: "26 Nov",
        homeCode: "MCI",
        awayCode: "RMA",
        score: "3 – 2",
        summary: "Erling Haaland brace sealed a late comeback at the Etihad.",
        oracleSource: "UEFA.com Official Report",
        resolvedOutcome: "MCI Win · Over 3.5 YES",
      },
      {
        id: "past-ucl-2",
        date: "26 Nov",
        homeCode: "LIV",
        awayCode: "BAR",
        score: "2 – 2",
        summary: "Mohamed Salah and Lamine Yamal traded screamers in a thriller.",
        oracleSource: "UEFA.com Official Report",
        resolvedOutcome: "BTTS YES · Draw",
      },
    ],
  },
  {
    id: "season-nba",
    title: "NBA 2026–27 Season",
    subtitle: "Eastern & Western Showdowns",
    sport: "basketball",
    sportLabel: "Basketball",
    accentFrom: "#EA580C",
    accentTo: "#1E293B",
    status: "ONGOING SEASON",
    volumeLabel: "$2.9M live vol",
    oracleFeed: "NBA.com Official Box Score · Chainlink CRE",
    featuredClubs: ["BOS", "LAL"],
    pastMatches: [
      {
        id: "past-nba-1",
        date: "30 Nov",
        homeCode: "BOS",
        awayCode: "LAL",
        score: "118 – 109",
        summary: "Jayson Tatum dropped 34 pts as Boston covered the -7.5 spread.",
        oracleSource: "NBA.com Official Box Score",
        resolvedOutcome: "BOS -7.5 YES",
      },
    ],
  },
  {
    id: "season-tennis",
    title: "ATP Tennis Open",
    subtitle: "Hard Court Championship",
    sport: "tennis",
    sportLabel: "Tennis",
    accentFrom: "#059669",
    accentTo: "#064E3B",
    status: "LIVE NOW",
    volumeLabel: "$1.7M live vol",
    oracleFeed: "ATP Tour Official Umpire Feed · Chainlink CRE",
    featuredClubs: ["ALC", "SIN"],
    pastMatches: [
      {
        id: "past-ten-1",
        date: "29 Nov",
        homeCode: "SIN",
        awayCode: "ALC",
        score: "6–4, 4–6, 7–6",
        summary: "Jannik Sinner edged Carlos Alcaraz in a dramatic 3rd-set tiebreak.",
        oracleSource: "ATPTour.com Official",
        resolvedOutcome: "Over 2.5 Sets YES · Sinner Win",
      },
    ],
  },
  {
    id: "season-f1",
    title: "Formula 1 · 2026 Finale",
    subtitle: "Abu Dhabi Grand Prix",
    sport: "motorsport",
    sportLabel: "Motorsport",
    accentFrom: "#DC2626",
    accentTo: "#18181B",
    status: "FINALE WEEK",
    volumeLabel: "$2.1M live vol",
    oracleFeed: "FIA Official Race Classification · Chainlink CRE",
    featuredClubs: ["RBR", "FER"],
    pastMatches: [
      {
        id: "past-f1-1",
        date: "24 Nov",
        homeCode: "FER",
        awayCode: "RBR",
        score: "P1 – P2",
        summary: "Lewis Hamilton took victory in Vegas ahead of Max Verstappen.",
        oracleSource: "FIA.com Official Classification",
        resolvedOutcome: "Ferrari Podium YES",
      },
    ],
  },
  {
    id: "season-ufc",
    title: "UFC 323 · Main Event",
    subtitle: "Championship Fight Night",
    sport: "esports",
    sportLabel: "UFC / Combat",
    accentFrom: "#9333EA",
    accentTo: "#0F172A",
    status: "ONGOING SEASON",
    volumeLabel: "$1.4M live vol",
    oracleFeed: "UFCStats Official Decision · Chainlink CRE",
    featuredClubs: ["TOP", "VOL"],
    pastMatches: [
      {
        id: "past-ufc-1",
        date: "22 Nov",
        homeCode: "TOP",
        awayCode: "VOL",
        score: "R3 KO",
        summary: "Ilia Topuria retained the belt with a clean 3rd-round finish.",
        oracleSource: "UFCStats.com Official",
        resolvedOutcome: "Fight Under 3.5 Rds YES",
      },
    ],
  },
];
