import { NextRequest, NextResponse } from "next/server";
import { fetchLiveSportsMatches } from "@/lib/sports-feed";
import { getSpartaState } from "@/lib/store";
import { VENUE_CAPABILITIES } from "@/lib/venues";
import { fetchPostsFromD1 } from "@/lib/d1";
import { SocialPost } from "@/lib/types";
import { feedService, hasInterests, parseInterests, personaliseMarkets, personaliseMatches, personalisePosts } from "@/server/feed";

export const dynamic = "force-dynamic";

function mergePostsWithD1(seeded: SocialPost[], d1Rows: Awaited<ReturnType<typeof fetchPostsFromD1>>): SocialPost[] {
  const seen = new Set<string>();
  const merged: SocialPost[] = [];
  for (const r of d1Rows) {
    seen.add(r.id);
    let tagged: string[] = [];
    try {
      tagged = JSON.parse(r.tagged_markets || "[]");
    } catch {
      tagged = [];
    }
    merged.push({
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
  for (const s of seeded) {
    if (!seen.has(s.id)) merged.push(s);
  }
  return merged;
}

export async function GET(req: NextRequest) {
  const [matches, d1Posts, interests] = await Promise.all([
    fetchLiveSportsMatches(),
    fetchPostsFromD1(),
    feedService().interests(parseInterests(req.nextUrl.searchParams)),
  ]);
  const state = getSpartaState();
  const rankedMarkets = personaliseMarkets(state.markets, matches, interests);
  const posts = personalisePosts(mergePostsWithD1(state.posts, d1Posts), rankedMarkets, matches, interests, Date.now());
  const personal = hasInterests(interests);

  return NextResponse.json(
    {
      matches: personaliseMatches(matches, interests),
      markets: rankedMarkets,
      posts,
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
        // A personalised feed must never be stored by a shared cache and served to someone else.
        "Cache-Control": personal ? "private, no-store" : "public, s-maxage=10, stale-while-revalidate=30",
      },
    }
  );
}
