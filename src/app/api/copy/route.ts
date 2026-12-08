import { type NextRequest, NextResponse } from "next/server";
import { copyService } from "@/server/copy";
import { handle, ok } from "@/server/copy/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { pickFields } from "@/lib/json-guards";

export async function GET(req: NextRequest) {
  return handle(async () => ok(await copyService().copying(req.nextUrl.searchParams.get("follower") ?? "")));
}

export async function POST(req: NextRequest) {
  if (!checkRateLimit(req, "copy", 20, 60_000).ok) {
    return NextResponse.json({ error: "Rate limit exceeded. Try again shortly." }, { status: 429 });
  }

  return handle(async () => {
    const b = pickFields(await req.json(), {
      followerHandle: "string",
      leaderHandle: "string",
      perTradeUsd: "number",
      budgetUsd: "number",
      maxPrice: "number",
    });
    // Missing numbers become NaN, which the service's validation rejects with a clear message.
    const follow = await copyService().follow({
      followerHandle: b.followerHandle ?? "",
      leaderHandle: b.leaderHandle ?? "",
      perTradeUsd: b.perTradeUsd ?? Number.NaN,
      budgetUsd: b.budgetUsd ?? Number.NaN,
      maxPrice: b.maxPrice ?? Number.NaN,
    });

    return ok(follow, 201);
  });
}
