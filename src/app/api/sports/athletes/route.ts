import { type NextRequest } from "next/server";
import { CACHE_LIST, handle, ok } from "@/server/sports/http";
import { newNamedListParams } from "@/server/sports/params";
import { sportsService } from "@/server/sports";
import { filterFallbackAthletes } from "@/lib/sports-directory-fallback";

export async function GET(req: NextRequest) {
  return handle(async () => {
    const params = newNamedListParams(req.nextUrl.searchParams);
    try {
      const page = await sportsService().athletes(params);
      if (page.items.length > 0) {
        return ok(page, CACHE_LIST);
      }
    } catch {
      // D1 sports index unavailable or empty — fall back to curated server directory
    }
    const items = filterFallbackAthletes(params.query, params.limit);
    return ok({ items, nextCursor: null }, CACHE_LIST);
  });
}
