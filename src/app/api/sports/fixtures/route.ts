import { type NextRequest } from "next/server";
import { CACHE_LIST, CACHE_LIVE, handle, ok } from "@/server/sports/http";
import { newFixtureListParams } from "@/server/sports/params";
import { sportsService } from "@/server/sports";

export async function GET(req: NextRequest) {
  return handle(async () => {
    const p = newFixtureListParams(req.nextUrl.searchParams);

    return ok(await sportsService().fixtures(p), p.status === "live" ? CACHE_LIVE : CACHE_LIST);
  });
}
