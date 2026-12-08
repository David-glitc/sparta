import { type Athlete, type League, type ScoreboardSnapshot, type Season, type StandingsGroup, type Team } from "./model";

export interface DateWindow {
  from: Date;
  to: Date;
}

export interface SportsProvider {
  scoreboard(league: League, window: DateWindow, now: Date): Promise<ScoreboardSnapshot>;
  teams(league: League, now: Date): Promise<Team[]>;
  roster(league: League, team: Team, now: Date): Promise<Athlete[]>;
  standings(league: League, season: Season): Promise<StandingsGroup[]>;
}

export class FetchBudget {
  private used = 0;

  constructor(private readonly limit: number) {}

  take(): boolean {
    if (this.used >= this.limit) return false;
    this.used++;

    return true;
  }

  get spent(): number {
    return this.used;
  }
}

export class BudgetExhausted extends Error {
  constructor() {
    super("fetch budget exhausted");
  }
}
