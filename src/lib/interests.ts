// What this browser knows about the visitor's taste, and how it is sent to /api/feed.
// Pure apart from localStorage access, which is guarded: no React, no fetch.

import { asRecord } from "@/lib/json-guards";

const ONBOARDING_KEY = "sparta_onboarding_v1";
const TEAMS_KEY = "sparta_teams_v1";
const MAX_TEAMS = 20;

// Onboarding stores the chip labels the visitor tapped; the feed speaks in sport keys.
const SPORT_BY_LABEL: Record<string, string> = {
  football: "football",
  nba: "basketball",
  basketball: "basketball",
  "formula 1": "motorsport",
  f1: "motorsport",
  motorsport: "motorsport",
  tennis: "tennis",
  ufc: "esports",
  esports: "esports",
};

export interface ClientInterests {
  handle?: string;
  sports: string[];
  follows: string[];
  teams: string[];
}

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function sportsFromLabels(labels: unknown): string[] {
  if (!Array.isArray(labels)) return [];
  const keys = labels
    .filter((l): l is string => typeof l === "string")
    .map((l) => SPORT_BY_LABEL[l.trim().toLowerCase()])
    .filter((k): k is string => Boolean(k));
  return [...new Set(keys)];
}

export function savedSports(): string[] {
  return sportsFromLabels(asRecord(readJson(ONBOARDING_KEY)).favoriteSports);
}

export function savedTeams(): string[] {
  const teams = readJson(TEAMS_KEY);
  return Array.isArray(teams) ? teams.filter((t): t is string => typeof t === "string") : [];
}

// Newest first, no repeats, capped, so one old trade does not steer the feed for ever.
export function withTeams(existing: string[], added: string[]): string[] {
  const fresh = added.map((t) => t.trim().toUpperCase()).filter(Boolean);
  return [...new Set([...fresh, ...existing])].slice(0, MAX_TEAMS);
}

export function rememberTeams(added: string[]): void {
  try {
    localStorage.setItem(TEAMS_KEY, JSON.stringify(withTeams(savedTeams(), added)));
  } catch {
    // Private mode or full storage: the feed just stays less personal.
  }
}

// Empty fields are left out, so a visitor with no signals gets the shared, cacheable feed.
export function feedQuery(i: ClientInterests): string {
  const params = new URLSearchParams();
  if (i.handle) params.set("handle", i.handle);
  if (i.sports.length) params.set("sports", i.sports.join(","));
  if (i.follows.length) params.set("follows", i.follows.join(","));
  if (i.teams.length) params.set("teams", i.teams.join(","));
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}
