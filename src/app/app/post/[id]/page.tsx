import React from "react";
import { notFound } from "next/navigation";
import { getSpartaState } from "@/lib/store";
import { fetchLiveSportsMatches } from "@/lib/sports-feed";
import { buildLiveFeedPosts } from "@/lib/live-feed-builder";
import { PostDetailClient } from "@/components/PostDetailClient";

export const dynamic = "force-dynamic";

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const decodedId = decodeURIComponent(id);
  const state = getSpartaState();

  const [livePosts, matches] = await Promise.all([
    buildLiveFeedPosts(state.markets),
    fetchLiveSportsMatches(),
  ]);

  const allPosts = [...livePosts, ...state.posts];
  const post =
    allPosts.find((p) => p.id === decodedId || p.id === id) ??
    allPosts.find((p) => p.id === `news-${decodedId}`);

  if (!post) notFound();

  const linkedMarkets = post.taggedMarketIds
    .map((mid) => state.markets.find((m) => m.id === mid))
    .filter((m): m is NonNullable<typeof m> => Boolean(m));

  const matchMap = Object.fromEntries(matches.map((m) => [m.id, m]));

  return <PostDetailClient post={post} linkedMarkets={linkedMarkets} matchMap={matchMap} />;
}
