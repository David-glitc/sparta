import { CACHE_CATALOG, handle, ok } from "@/server/sports/http";
import { sportsService } from "@/server/sports";

export async function GET() {
  return handle(async () => ok({ sports: await sportsService().catalog() }, CACHE_CATALOG));
}
