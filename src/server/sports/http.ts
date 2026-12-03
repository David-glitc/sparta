import { NextResponse } from "next/server";
import {
  ErrFixtureNotFound,
  ErrIndexUnavailable,
  ErrInvalidCursor,
  ErrInvalidParam,
  ErrLeagueNotFound,
  ErrStandingsNotFound,
  ErrTeamNotFound,
  ErrUnauthorized,
} from "./errors";

export const CACHE_LIVE = "public, s-maxage=10, stale-while-revalidate=30";
export const CACHE_LIST = "public, s-maxage=30, stale-while-revalidate=120";
export const CACHE_CATALOG = "public, s-maxage=300, stale-while-revalidate=3600";

const STATUS = new Map<Error, number>([
  [ErrInvalidCursor, 400],
  [ErrInvalidParam, 400],
  [ErrUnauthorized, 401],
  [ErrLeagueNotFound, 404],
  [ErrFixtureNotFound, 404],
  [ErrTeamNotFound, 404],
  [ErrStandingsNotFound, 404],
  [ErrIndexUnavailable, 503],
]);

export function ok(data: unknown, cache: string): NextResponse {
  return NextResponse.json(data, { headers: { "Cache-Control": cache } });
}

export async function handle(run: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await run();
  } catch (err) {
    const status = err instanceof Error ? STATUS.get(err) : undefined;
    if (status) {
      return NextResponse.json({ error: (err as Error).message }, { status, headers: { "Cache-Control": "no-store" } });
    }
    console.error("sports api", err);

    return NextResponse.json({ error: "internal error" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
