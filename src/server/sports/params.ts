import { ErrInvalidCursor, ErrInvalidParam } from "./errors";
import { type FixtureListParams, type FixtureStatus, type KeysetCursor, type NamedListParams, type SortOrder } from "./model";

export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

const STATUSES: FixtureStatus[] = ["live", "upcoming", "final", "postponed"];
const ID_PATTERN = /^[a-z0-9][a-z0-9:._-]{0,63}$/i;

export function encodeCursor(c: KeysetCursor): string {
  const bytes = new TextEncoder().encode(JSON.stringify([c.key, c.id]));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);

  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeCursor(raw: string | null): KeysetCursor | null {
  if (!raw) return null;
  try {
    const bin = atob(raw.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
    if (!Array.isArray(parsed) || parsed.length !== 2 || typeof parsed[0] !== "string" || typeof parsed[1] !== "string") {
      throw ErrInvalidCursor;
    }

    return { key: parsed[0], id: parsed[1] };
  } catch {
    throw ErrInvalidCursor;
  }
}

function parseLimit(raw: string | null): number {
  if (raw === null) return DEFAULT_LIMIT;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) throw ErrInvalidParam;

  return Math.min(n, MAX_LIMIT);
}

function parseId(raw: string | null): string | null {
  if (raw === null || raw === "") return null;
  if (!ID_PATTERN.test(raw)) throw ErrInvalidParam;

  return raw;
}

function parseIsoDate(raw: string | null): string | null {
  if (raw === null || raw === "") return null;
  const t = Date.parse(raw);
  if (Number.isNaN(t)) throw ErrInvalidParam;

  return new Date(t).toISOString();
}

function parseStatus(raw: string | null): FixtureStatus | null {
  if (raw === null || raw === "") return null;
  if (!STATUSES.includes(raw as FixtureStatus)) throw ErrInvalidParam;

  return raw as FixtureStatus;
}

// Results read newest first, everything else soonest first, unless the caller asks otherwise.
function parseOrder(raw: string | null, status: FixtureStatus | null): SortOrder {
  if (raw === "asc" || raw === "desc") return raw;
  if (raw !== null && raw !== "") throw ErrInvalidParam;

  return status === "final" ? "desc" : "asc";
}

export function newFixtureListParams(q: URLSearchParams): FixtureListParams {
  const status = parseStatus(q.get("status"));

  return {
    sportId: parseId(q.get("sport")),
    leagueId: parseId(q.get("league")),
    teamId: parseId(q.get("team")),
    status,
    from: parseIsoDate(q.get("from")),
    to: parseIsoDate(q.get("to")),
    order: parseOrder(q.get("order"), status),
    limit: parseLimit(q.get("limit")),
    after: decodeCursor(q.get("cursor")),
  };
}

export function newNamedListParams(q: URLSearchParams): NamedListParams {
  const query = q.get("q")?.trim() ?? "";
  if (query.length > 64) throw ErrInvalidParam;

  return {
    sportId: parseId(q.get("sport")),
    leagueId: parseId(q.get("league")),
    teamId: parseId(q.get("team")),
    query: query === "" ? null : query,
    limit: parseLimit(q.get("limit")),
    after: decodeCursor(q.get("cursor")),
  };
}

export function requireId(raw: string): string {
  const id = parseId(decodeURIComponent(raw));
  if (!id) throw ErrInvalidParam;

  return id;
}
