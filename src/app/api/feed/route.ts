import { NextResponse } from "next/server";
import { fetchLiveSportsMatches } from "@/lib/sports-feed";
import { getSpartaState } from "@/lib/store";
import { rankMarkets } from "@/lib/ranking";
import { VENUE_CAPABILITIES } from "@/lib/venues";
import { fetchPostsFromD1 } from "@/lib/d1";
import { SocialPost } from "@/lib/types";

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

export async function GET() {
  const [matches, d1Posts] = await Promise.all([fetchLiveSportsMatches(), fetchPostsFromD1()]);
  const state = getSpartaState();
  const rankedMarkets = rankMarkets(state.markets, matches);
  const posts = mergePostsWithD1(state.posts, d1Posts);

  return NextResponse.json(
    {
      matches,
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
        "Cache-Control": "public, s-maxage=10, stale-while-revalidate=30",
      },
    }
  );
}
