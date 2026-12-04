import { NextRequest, NextResponse } from "next/server";
import { fetchLiveSportsMatches } from "@/lib/sports-feed";
import { getSpartaState } from "@/lib/store";
import { VENUE_CAPABILITIES } from "@/lib/venues";
import { buildLiveFeedPosts } from "@/lib/live-feed-builder";
import { feedService, hasInterests, parseInterests, personaliseMarkets, personaliseMatches, personalisePosts } from "@/server/feed";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const state = getSpartaState();
  const [matches, interests, livePosts] = await Promise.all([
    fetchLiveSportsMatches(),
    feedService().interests(parseInterests(req.nextUrl.searchParams)),
    buildLiveFeedPosts(state.markets),
  ]);

  const rankedMarkets = personaliseMarkets(state.markets, matches, interests);
  const posts = personalisePosts(livePosts, rankedMarkets, matches, interests, Date.now());
  const personal = hasInterests(interests);

  return NextResponse.json(
    {
      matches: personaliseMatches(matches, interests),
      markets: rankedMarkets,
      posts,
      // Strictly empty on global feed: portfolio positions & orders are loaded per signed-in user wallet via /api/orders?wallet=<pubkey>
      positions: [],
      orders: [],
      accruals: state.accruals,
      ledger: state.ledger.slice(0, 40),
      alerts: state.alerts.slice(0, 20),
      venues: Object.values(VENUE_CAPABILITIES),
      updatedAt: new Date().toISOString(),
    },
    {
      headers: {
        // A personalised feed must never be stored by a shared cache and served to someone else.
        "Cache-Control": personal ? "private, no-store" : "public, s-maxage=10, stale-while-revalidate=30",
      },
    }
  );
}
