import { NextResponse } from "next/server";
import { fetchLiveExternalOdds, getPoolConsensusBias } from "@/lib/live-odds";
import { getSpartaState } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const [externalQuotes, state] = await Promise.all([
    fetchLiveExternalOdds(),
    Promise.resolve(getSpartaState()),
  ]);

  const poolBiases = state.markets.map((m) => ({
    marketId: m.id,
    sport: m.sport,
    league: m.league,
    question: m.question,
    ...getPoolConsensusBias(m),
  }));

  return NextResponse.json({
    ok: true,
    updatedAt: new Date().toISOString(),
    sources: {
      polymarketGamma: externalQuotes.filter((q) => q.source === "polymarket-gamma").length,
      theOddsApi: externalQuotes.filter((q) => q.source === "odds-api").length,
      oddsApiConfigured: Boolean(process.env.ODDS_API_KEY),
    },
    poolBiases,
    externalQuotes: externalQuotes.slice(0, 12),
  });
}
