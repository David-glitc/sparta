import { type NextRequest } from "next/server";
import { CACHE_CATALOG, handle, ok } from "@/server/sports/http";
import { requireId } from "@/server/sports/params";
import { sportsService } from "@/server/sports";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => ok(await sportsService().league(requireId((await params).id)), CACHE_CATALOG));
}
