import { SpartaApp, type FeedPayload } from "@/components/SpartaApp";
import { fetchLiveSportsMatches } from "@/lib/sports-feed";
import { getSpartaState } from "@/lib/store";
import { rankMarkets } from "@/lib/ranking";
import { VENUE_CAPABILITIES } from "@/lib/venues";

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

  // Instant Twitter/X-like SSR feed: zero blank skeleton on first paint
  const matches = await fetchLiveSportsMatches();
  const state = getSpartaState();
  const rankedMarkets = rankMarkets(state.markets, matches);
  const initialFeed: FeedPayload = {
    matches,
    markets: rankedMarkets,
    posts: state.posts,
    positions: state.positions,
    accruals: state.accruals,
    alerts: state.alerts.slice(0, 20),
    venues: Object.values(VENUE_CAPABILITIES),
  };

  return <SpartaApp initialTab={initialTab} initialFeed={initialFeed} />;
}
