import { type NextRequest, NextResponse } from "next/server";
import { copyService } from "@/server/copy";
import { handle, ok } from "@/server/copy/http";
import { checkRateLimit } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  return handle(async () => ok(await copyService().copying(req.nextUrl.searchParams.get("follower") ?? "")));
}

export async function POST(req: NextRequest) {
  if (!checkRateLimit(req, "copy", 20, 60_000).ok) {
    return NextResponse.json({ error: "Rate limit exceeded. Try again shortly." }, { status: 429 });
  }

  return handle(async () => {
    const b = (await req.json()) as Record<string, unknown>;
    const follow = await copyService().follow({
      followerHandle: String(b.followerHandle ?? ""),
      leaderHandle: String(b.leaderHandle ?? ""),
      perTradeUsd: Number(b.perTradeUsd),
      budgetUsd: Number(b.budgetUsd),
      maxPrice: Number(b.maxPrice),
    });

    return ok(follow, 201);
  });
}
