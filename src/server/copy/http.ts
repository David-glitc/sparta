import { NextResponse } from "next/server";
import {
  ErrCopyUnavailable,
  ErrFollowNotFound,
  ErrInvalidAmount,
  ErrInvalidHandle,
  ErrInvalidMaxPrice,
  ErrInvalidStatus,
  ErrSelfCopy,
  ErrTooManyFollows,
} from "./errors";

const STATUS = new Map<Error, number>([
  [ErrInvalidHandle, 400],
  [ErrSelfCopy, 400],
  [ErrInvalidAmount, 400],
  [ErrInvalidMaxPrice, 400],
  [ErrInvalidStatus, 400],
  [ErrFollowNotFound, 404],
  [ErrTooManyFollows, 409],
  [ErrCopyUnavailable, 503],
]);

export async function handle(run: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await run();
  } catch (err) {
    const status = err instanceof Error ? STATUS.get(err) : undefined;
    if (status) return NextResponse.json({ error: (err as Error).message }, { status, headers: { "Cache-Control": "no-store" } });
    if (err instanceof SyntaxError) return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });
    console.error("copy api", err);

    return NextResponse.json({ error: "internal error" }, { status: 500 });
  }
}

export function ok(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}
