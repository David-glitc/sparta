import React from "react";
import { notFound } from "next/navigation";
import { getSpartaState } from "@/lib/store";
import { fetchLiveSportsMatches } from "@/lib/sports-feed";
import { PostDetailClient } from "@/components/PostDetailClient";

export const dynamic = "force-dynamic";

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const decodedId = decodeURIComponent(id);
  const [state, matches] = [getSpartaState(), await fetchLiveSportsMatches()];
  const post = state.posts.find((p) => p.id === decodedId) ?? state.posts[0];

  if (!post) notFound();

  const linkedMarkets = post.taggedMarketIds
    .map((mid) => state.markets.find((m) => m.id === mid))
    .filter((m): m is NonNullable<typeof m> => Boolean(m));

  const matchMap = Object.fromEntries(matches.map((m) => [m.id, m]));

  return <PostDetailClient post={post} linkedMarkets={linkedMarkets} matchMap={matchMap} />;
}
