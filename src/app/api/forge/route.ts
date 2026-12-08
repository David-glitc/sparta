import { type NextRequest, NextResponse } from "next/server";
import { commitToVault, forgeCreatorMarket } from "@/lib/store";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.question || !body.resolutionRule || !body.resolutionSource) {
      return NextResponse.json(
        { error: "Question, resolution rule, and named source are required." },
        { status: 400 }
      );
    }

    const market = forgeCreatorMarket({
      question: String(body.question),
      league: String(body.league || "UEFA Champions League"),
      sport: body.sport || "football",
      matchId: body.matchId || undefined,
      resolutionRule: String(body.resolutionRule),
      resolutionSource: String(body.resolutionSource),
      creatorHandle: String(body.creatorHandle || "spartan"),
      launchMode: body.launchMode === "direct_pool" ? "direct_pool" : "commit_vault",
      isDynamic: body.isDynamic !== false,
      initialYesPrice: Number(body.initialYesPrice ?? 0.5),
      seedCollateralUsd: Math.max(Number(body.seedCollateralUsd ?? 100), 10),
      commitDurationHours: Math.max(Number(body.commitDurationHours ?? 2), 0.25),
      vaultPda: body.vaultPda,
      txSignature: body.txSignature,
    });

    return NextResponse.json(market, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Forge failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.marketId) {
      return NextResponse.json({ error: "marketId required" }, { status: 400 });
    }
    const market = commitToVault(
      String(body.marketId),
      body.outcome === "no" ? "no" : "yes",
      Number(body.amountUsd ?? 0),
      Boolean(body.launchNow)
    );
    return NextResponse.json(market);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Vault update failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
