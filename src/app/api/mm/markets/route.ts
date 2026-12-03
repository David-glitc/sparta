import { NextResponse } from "next/server";
import { getSpartaState } from "@/lib/store";
import { getPoolConsensusBias } from "@/lib/live-odds";

export const dynamic = "force-dynamic";

/**
 * SPARTA Market Maker API — Active Markets & Fee Schedule
 * Registered Market Makers receive 0 bps (0%) maker fees on all sports pools.
 */
export async function GET(request: Request) {
  const apiKey = request.headers.get("x-sparta-mm-key");
  const isRegisteredMm = Boolean(apiKey && apiKey.startsWith("sparta_mm_"));
  const state = getSpartaState();

  const markets = state.markets.map((m) => {
    const spread = 0.02;
    const bestBid = Math.max(0.01, Number((m.yesPrice - spread / 2).toFixed(3)));
    const bestAsk = Math.min(0.99, Number((m.yesPrice + spread / 2).toFixed(3)));
    return {
      id: m.id,
      sport: m.sport,
      league: m.league,
      question: m.question,
      status: m.status,
      venue: m.venue,
      closeAt: m.closeAt,
      resolutionRule: m.resolutionRule,
      resolutionSource: m.resolutionSource,
      pricing: {
        yesMid: m.yesPrice,
        noMid: m.noPrice,
        yesBestBid: bestBid,
        yesBestAsk: bestAsk,
        spreadBps: 200,
      },
      volume24hUsd: m.volume24h,
      liquidityUsd: m.liquidity,
      consensusBias: getPoolConsensusBias(m),
    };
  });

  return NextResponse.json({
    ok: true,
    timestamp: new Date().toISOString(),
    authenticatedMarketMaker: isRegisteredMm,
    feeSchedule: {
      makerFeeBps: isRegisteredMm ? 0 : 25,
      takerFeeBps: 100, // 1.0% Buy/Sell pool volume fee
      creatorRewardBps: 10, // 0.1% creator volume share
      dailyTipFeeBps: 100, // 1.0% on cumulative daily tips
      rebateTiers: "10% - 25% daily USDC fee rebates",
    },
    count: markets.length,
    markets,
  });
}
