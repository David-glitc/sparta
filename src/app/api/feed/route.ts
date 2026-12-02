import { NextResponse } from "next/server";
import { fetchLiveSportsMatches } from "@/lib/sports-feed";
import { getSpartaState } from "@/lib/store";
import { rankMarkets } from "@/lib/ranking";
import { VENUE_CAPABILITIES } from "@/lib/venues";

export const dynamic = "force-dynamic";

export async function GET() {
  const matches = await fetchLiveSportsMatches();
  const state = getSpartaState();
  const rankedMarkets = rankMarkets(state.markets, matches);

  return NextResponse.json(
    {
      matches,
      markets: rankedMarkets,
      posts: state.posts,
      positions: state.positions,
      orders: state.orders.slice(0, 30),
      accruals: state.accruals,
      ledger: state.ledger.slice(0, 40),
      alerts: state.alerts.slice(0, 20),
      venues: Object.values(VENUE_CAPABILITIES),
      updatedAt: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=15, stale-while-revalidate=60",
      },
    }
  );
}
