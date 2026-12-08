import { type InterestsSpec, type Sport, SPORTS } from "./model";

const HANDLE = /^[a-z0-9_]{1,30}$/;
const TEAM = /^[A-Z0-9]{2,5}$/;

function list(params: URLSearchParams, key: string, max: number): string[] {
  return (params.get(key) ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, max);
}

// Reads ?handle=&sports=&follows=&teams= and drops anything malformed. Never throws.
export function parseInterests(params: URLSearchParams): InterestsSpec {
  const handle = (params.get("handle") ?? "").toLowerCase();

  return {
    handle: HANDLE.test(handle) ? handle : undefined,
    sports: [...new Set(list(params, "sports", 10).filter((s): s is Sport => (SPORTS as readonly string[]).includes(s)))],
    follows: [...new Set(list(params, "follows", 200).map((h) => h.toLowerCase()).filter((h) => HANDLE.test(h)))],
    teams: [...new Set(list(params, "teams", 50).map((t) => t.toUpperCase()).filter((t) => TEAM.test(t)))],
  };
}
