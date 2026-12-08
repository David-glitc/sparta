import { type NextRequest, NextResponse } from "next/server";
import { fetchLiveSportsMatches } from "@/lib/sports-feed";
import { getSpartaState } from "@/lib/store";
import { getAllLiveMarkets } from "@/lib/polymarket-live";
import { VENUE_CAPABILITIES } from "@/lib/venues";
import { buildLiveFeedPosts, fetchLiveCreatorAccrualsFromD1 } from "@/lib/live-feed-builder";
import { feedService, hasInterests, parseInterests, personaliseMarkets, personaliseMatches, personalisePosts } from "@/server/feed";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const forceRefresh = req.nextUrl.searchParams.get("refresh") === "1";
  const state = getSpartaState();
  const [liveMarkets, matches, interests] = await Promise.all([
    getAllLiveMarkets(),
    fetchLiveSportsMatches(),
    feedService().interests(parseInterests(req.nextUrl.searchParams)),
  ]);
  const [livePosts, liveAccruals] = await Promise.all([
    buildLiveFeedPosts(liveMarkets, { forceRefresh }),
    fetchLiveCreatorAccrualsFromD1(liveMarkets),
  ]);

  const rankedMarkets = personaliseMarkets(liveMarkets, matches, interests);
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
      accruals: liveAccruals,
      ledger: state.ledger.slice(0, 40),
      alerts: state.alerts.slice(0, 20),
      venues: Object.values(VENUE_CAPABILITIES),
      updatedAt: new Date().toISOString(),
    },
    {
      headers: {
        // A personalised or force-refreshed feed must never be stored by a shared cache.
        "Cache-Control":
          personal || forceRefresh
            ? "private, no-store"
            : "public, s-maxage=15, stale-while-revalidate=60",
      },
    }
  );
}
