import React from "react";
import { notFound } from "next/navigation";
import { fetchLiveSportsMatches } from "@/lib/sports-feed";
import {
  fetchLiveOrderBookForMarket,
  findLiveMarketById,
  getAllLiveMarkets,
} from "@/lib/polymarket-live";
import { MarketDetailPageClient } from "@/components/MarketDetailPageClient";

export const dynamic = "force-dynamic";

export default async function MarketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const decodedId = decodeURIComponent(id);
  const [foundMarket, allMarkets, matches] = await Promise.all([
    findLiveMarketById(decodedId),
    getAllLiveMarkets(),
    fetchLiveSportsMatches(),
  ]);
  const market = foundMarket ?? allMarkets[0];

  if (!market) notFound();

  const match = market.matchId
    ? matches.find((m) => m.id === market.matchId)
    : undefined;

  const orderBook = await fetchLiveOrderBookForMarket(market);

  return <MarketDetailPageClient market={market} match={match} orderBook={orderBook} />;
}
