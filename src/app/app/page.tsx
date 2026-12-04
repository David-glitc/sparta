import { SpartaApp, type FeedPayload } from "@/components/SpartaApp";
import { fetchLiveSportsMatches } from "@/lib/sports-feed";
import { getSpartaState } from "@/lib/store";
import { NO_INTERESTS, personaliseMarkets } from "@/server/feed";
import { VENUE_CAPABILITIES } from "@/lib/venues";
import { buildLiveFeedPosts, fetchLiveOrdersAndPositionsFromD1 } from "@/lib/live-feed-builder";

export const dynamic = "force-dynamic";

export default async function AppRoutePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const validTabs = ["feed", "matches", "leaderboard", "create", "portfolio", "rewards", "settings"] as const;
  const initialTab = validTabs.includes(params.tab as (typeof validTabs)[number])
    ? (params.tab as (typeof validTabs)[number])
    : "feed";

  const state = getSpartaState();
  // Real SSR feed: live ESPN fixtures + real D1 posts + live ESPN breaking news + real D1 positions
  const [matches, livePosts, d1OrdersData] = await Promise.all([
    fetchLiveSportsMatches(),
    buildLiveFeedPosts(state.markets),
    fetchLiveOrdersAndPositionsFromD1(state.markets),
  ]);

  const rankedMarkets = personaliseMarkets(state.markets, matches, NO_INTERESTS);

  const initialFeed: FeedPayload = {
    matches,
    markets: rankedMarkets,
    posts: livePosts,
    positions: d1OrdersData.positions,
    accruals: state.accruals,
    alerts: state.alerts.slice(0, 20),
    venues: Object.values(VENUE_CAPABILITIES),
  };

  return <SpartaApp initialTab={initialTab} initialFeed={initialFeed} />;
}
