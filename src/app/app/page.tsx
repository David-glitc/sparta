import { SpartaApp, type FeedPayload } from "@/components/SpartaApp";
import { fetchLiveSportsMatches } from "@/lib/sports-feed";
import { getSpartaState } from "@/lib/store";
import { NO_INTERESTS, personaliseMarkets } from "@/server/feed";
import { VENUE_CAPABILITIES } from "@/lib/venues";
import { fetchPostsFromD1 } from "@/lib/d1";
import { SocialPost } from "@/lib/types";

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

  // Instant Twitter/X-like SSR feed merged with live D1 posts
  const [matches, d1Rows] = await Promise.all([fetchLiveSportsMatches(), fetchPostsFromD1()]);
  const state = getSpartaState();
  // First paint is the anonymous ranking; the client then asks /api/feed for the visitor's own.
  const rankedMarkets = personaliseMarkets(state.markets, matches, NO_INTERESTS);

  const seen = new Set<string>();
  const mergedPosts: SocialPost[] = [];
  for (const r of d1Rows) {
    seen.add(r.id);
    let tagged: string[] = [];
    try { tagged = JSON.parse(r.tagged_markets || "[]"); } catch { tagged = []; }
    mergedPosts.push({
      id: r.id,
      authorHandle: r.author_handle,
      authorName: r.author_name,
      authorTier: "Verified",
      brierScore: 0.16,
      body: r.body,
      taggedMarketIds: tagged,
      likes: r.likes ?? 1,
      replies: 0,
      createdAt: r.created_at,
    });
  }
  for (const s of state.posts) {
    if (!seen.has(s.id)) mergedPosts.push(s);
  }

  const initialFeed: FeedPayload = {
    matches,
    markets: rankedMarkets,
    posts: mergedPosts,
    positions: state.positions,
    accruals: state.accruals,
    alerts: state.alerts.slice(0, 20),
    venues: Object.values(VENUE_CAPABILITIES),
  };

  return <SpartaApp initialTab={initialTab} initialFeed={initialFeed} />;
}
