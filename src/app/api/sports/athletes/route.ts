import { NextRequest } from "next/server";
import { CACHE_LIST, handle, ok } from "@/server/sports/http";
import { newNamedListParams } from "@/server/sports/params";
import { sportsService } from "@/server/sports";

export async function GET(req: NextRequest) {
  return handle(async () => ok(await sportsService().athletes(newNamedListParams(req.nextUrl.searchParams)), CACHE_LIST));
}
