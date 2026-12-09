import { SpartaApp, type FeedPayload } from "@/components/SpartaApp";
import { fetchLiveSportsMatches } from "@/lib/sports-feed";
import { getSpartaState } from "@/lib/store";
import { getAllLiveMarkets } from "@/lib/polymarket-live";
import { NO_INTERESTS, personaliseMarkets } from "@/server/feed";
import { VENUE_CAPABILITIES } from "@/lib/venues";
import { buildLiveFeedPosts, fetchLiveCreatorAccrualsFromD1 } from "@/lib/live-feed-builder";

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
  // Real SSR feed: live Polymarket sports markets + live ESPN fixtures + real D1 posts + live ESPN breaking news
  const [liveMarkets, matches] = await Promise.all([
    getAllLiveMarkets(),
    fetchLiveSportsMatches(),
  ]);
  const [livePosts, liveAccruals] = await Promise.all([
    buildLiveFeedPosts(liveMarkets),
    fetchLiveCreatorAccrualsFromD1(liveMarkets),
  ]);

  const rankedMarkets = personaliseMarkets(liveMarkets, matches, NO_INTERESTS);

  const initialFeed: FeedPayload = {
    matches,
    markets: rankedMarkets,
    posts: livePosts,
    positions: [],
    accruals: liveAccruals,
    alerts: state.alerts.slice(0, 20),
    venues: Object.values(VENUE_CAPABILITIES),
  };

  return <SpartaApp initialTab={initialTab} initialFeed={initialFeed} />;
}
