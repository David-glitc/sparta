export type FixtureStatus = "live" | "upcoming" | "final" | "postponed";
export type SettlementStatus = "open" | "resulted" | "settled" | "void";
export type SettlementPhase = "open" | "in_dispute_window" | "ready_to_settle" | "settled" | "void";
export type CompetitorKind = "team" | "athlete";
export type SortOrder = "asc" | "desc";

export interface Sport {
  id: string;
  name: string;
  displayOrder: number;
}

export interface League {
  id: string;
  sportId: string;
  name: string;
  shortName: string;
  providerPath: string | null;
  accent: string;
  officialSourceName: string;
  officialSourceUrl: string;
  disputeWindowSecs: number;
  displayOrder: number;
  isActive: boolean;
}

export interface Season {
  id: string;
  leagueId: string;
  year: number;
  label: string;
  startsAt: string | null;
  endsAt: string | null;
  isCurrent: boolean;
  logoUrl: string | null;
  updatedAt: string;
}

export interface StandingsRow {
  rank: number;
  teamId: string;
  teamName: string;
  teamCode: string;
  logoUrl: string | null;
  stats: Record<string, string>;
}

export interface StandingsGroup {
  name: string;
  rows: StandingsRow[];
}

export interface Standings {
  seasonId: string;
  leagueId: string;
  groups: StandingsGroup[];
  updatedAt: string;
}

export interface Team {
  id: string;
  sportId: string;
  providerId: string;
  code: string;
  name: string;
  shortName: string;
  colors: [string, string, string];
  logoUrl: string | null;
  updatedAt: string;
}

export interface Athlete {
  id: string;
  sportId: string;
  providerId: string;
  teamId: string | null;
  fullName: string;
  shortName: string;
  position: string | null;
  jersey: string | null;
  country: string | null;
  headshotUrl: string | null;
  updatedAt: string;
}

export interface Competitor {
  id: string;
  kind: CompetitorKind;
  side: "home" | "away" | null;
  name: string;
  shortName: string;
  code: string;
  score: string | null;
  order: number | null;
  winner: boolean | null;
  imageUrl: string | null;
}

export interface FixtureEvent {
  clock: string;
  type: string;
  side: "home" | "away" | null;
  text: string;
}

export interface Fixture {
  id: string;
  providerId: string;
  sportId: string;
  leagueId: string;
  seasonId: string | null;
  name: string;
  status: FixtureStatus;
  clock: string | null;
  period: number | null;
  kickoffAt: string;
  venueName: string | null;
  venueCity: string | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeScore: string | null;
  awayScore: string | null;
  competitors: Competitor[];
  updatedAt: string;
}

export interface FixtureDetail extends Fixture {
  stats: Record<string, Record<string, string>> | null;
  events: FixtureEvent[];
  verifier: VerifierView | null;
}

export interface VerifierView extends OracleVerifier {
  phase: SettlementPhase;
  disputeEndsAt: string | null;
}

export interface OracleVerifier {
  fixtureId: string;
  officialSourceName: string;
  officialSourceUrl: string;
  chainlinkFeedId: string | null;
  disputeWindowSecs: number;
  settlementStatus: SettlementStatus;
  outcome: string | null;
  resultAt: string | null;
  updatedAt: string;
}

export interface IngestState {
  leagueId: string;
  lastRunAt: string | null;
  lastOkAt: string | null;
  lastError: string | null;
  fixturesSeen: number;
  wideWindowAt: string | null;
  standingsAt: string | null;
  teamsAt: string | null;
  rosterCursor: number;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface FixtureListParams {
  sportId: string | null;
  leagueId: string | null;
  teamId: string | null;
  status: FixtureStatus | null;
  from: string | null;
  to: string | null;
  order: SortOrder;
  limit: number;
  after: KeysetCursor | null;
}

export interface NamedListParams {
  sportId: string | null;
  leagueId: string | null;
  teamId: string | null;
  query: string | null;
  limit: number;
  after: KeysetCursor | null;
}

export interface KeysetCursor {
  key: string;
  id: string;
}

export interface ScoreboardSnapshot {
  league: League;
  season: Season | null;
  teams: Team[];
  athletes: Athlete[];
  fixtures: FixtureWrite[];
  verifiers: OracleVerifier[];
}

export interface FixtureWrite extends Fixture {
  stats: Record<string, Record<string, string>> | null;
  events: FixtureEvent[];
}

export interface IngestReport {
  startedAt: string;
  finishedAt: string;
  subrequests: number;
  leagues: Array<{ leagueId: string; ok: boolean; fixtures: number; teams: number; athletes: number; error?: string }>;
}
