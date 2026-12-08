import { type NextRequest } from "next/server";
import { ErrUnauthorized } from "@/server/sports/errors";
import { handle, ok } from "@/server/sports/http";
import { sportsService } from "@/server/sports";

function authorized(req: NextRequest): boolean {
  const secret = process.env.SPORTS_INGEST_SECRET;
  if (!secret) return false;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i++) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);

  return diff === 0;
}

export async function POST(req: NextRequest) {
  return handle(async () => {
    if (!authorized(req)) throw ErrUnauthorized;

    return ok(await sportsService().ingest(new Date()), "no-store");
  });
}
