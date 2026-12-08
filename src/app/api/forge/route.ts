import { type NextRequest, NextResponse } from "next/server";
import { commitToVault, forgeCreatorMarket } from "@/lib/store";
import { asRecord, optionalString } from "@/lib/json-guards";
import { asMarketSport } from "@/lib/sport-keys";

/** A number from the body, or the fallback when it's missing or not numeric. */
function numberOr(value: unknown, fallback: number): number {
  const n = Number(value ?? fallback);
  return Number.isFinite(n) ? n : fallback;
}

export async function POST(req: NextRequest) {
  try {
    const body = asRecord(await req.json());
    const question = optionalString(body.question)?.trim();
    const resolutionRule = optionalString(body.resolutionRule)?.trim();
    const resolutionSource = optionalString(body.resolutionSource)?.trim();
    if (!question || !resolutionRule || !resolutionSource) {
      return NextResponse.json(
        { error: "Question, resolution rule, and named source are required." },
        { status: 400 }
      );
    }

    const market = forgeCreatorMarket({
      question,
      league: optionalString(body.league) || "UEFA Champions League",
      sport: asMarketSport(body.sport) ?? "football",
      matchId: optionalString(body.matchId) || undefined,
      resolutionRule,
      resolutionSource,
      creatorHandle: optionalString(body.creatorHandle) || "spartan",
      launchMode: body.launchMode === "direct_pool" ? "direct_pool" : "commit_vault",
      isDynamic: body.isDynamic !== false,
      initialYesPrice: numberOr(body.initialYesPrice, 0.5),
      seedCollateralUsd: Math.max(numberOr(body.seedCollateralUsd, 100), 10),
      commitDurationHours: Math.max(numberOr(body.commitDurationHours, 2), 0.25),
      vaultPda: optionalString(body.vaultPda),
      txSignature: optionalString(body.txSignature),
    });

    return NextResponse.json(market, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Forge failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = asRecord(await req.json());
    const marketId = optionalString(body.marketId);
    if (!marketId) {
      return NextResponse.json({ error: "marketId required" }, { status: 400 });
    }
    const market = commitToVault(
      marketId,
      body.outcome === "no" ? "no" : "yes",
      numberOr(body.amountUsd, 0),
      body.launchNow === true
    );
    return NextResponse.json(market);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Vault update failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
