import type { SportKey } from "@/lib/types";

export type Sport = Exclude<SportKey, "all">;

export const SPORTS: readonly Sport[] = ["football", "basketball", "tennis", "motorsport", "esports"];

// What one visitor cares about. Handles are lowercase, team codes uppercase (e.g. "ARS").
export interface Interests {
  sports: Sport[];
  follows: string[];
  teams: string[];
}

// What the browser told us, before it is merged with the stored profile.
export interface InterestsSpec extends Interests {
  handle?: string;
}

export const NO_INTERESTS: Interests = { sports: [], follows: [], teams: [] };

export function hasInterests(i: Interests): boolean {
  return i.sports.length > 0 || i.follows.length > 0 || i.teams.length > 0;
}
