import React from "react";
import { notFound } from "next/navigation";
import { getSpartaState } from "@/lib/store";
import { fetchLiveSportsMatches } from "@/lib/sports-feed";
import { MarketDetailPageClient } from "@/components/MarketDetailPageClient";
import { OrderBook } from "@/lib/types";

export const dynamic = "force-dynamic";

function buildOrderBookForMarket(yesPrice: number): OrderBook {
  const clamp = (v: number) => Math.max(0.01, Math.min(0.99, Number(v.toFixed(2))));
  return {
    bids: [
      { price: clamp(yesPrice - 0.01), size: 3250 },
      { price: clamp(yesPrice - 0.02), size: 4800 },
      { price: clamp(yesPrice - 0.03), size: 2150 },
      { price: clamp(yesPrice - 0.05), size: 6100 },
      { price: clamp(yesPrice - 0.07), size: 3900 },
    ],
    asks: [
      { price: clamp(1 - yesPrice - 0.01), size: 2890 },
      { price: clamp(1 - yesPrice - 0.02), size: 4120 },
      { price: clamp(1 - yesPrice - 0.04), size: 5400 },
      { price: clamp(1 - yesPrice - 0.06), size: 3100 },
      { price: clamp(1 - yesPrice - 0.08), size: 4750 },
    ],
    spreadBps: 100,
    depthAt2Pct: 12400,
    lastTrade: yesPrice,
  };
}

export default async function MarketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const decodedId = decodeURIComponent(id);
  const [state, matches] = [getSpartaState(), await fetchLiveSportsMatches()];
  const market = state.markets.find((m) => m.id === decodedId) ?? state.markets[0];

  if (!market) notFound();

  const match = market.matchId
    ? matches.find((m) => m.id === market.matchId)
    : undefined;

  const orderBook = buildOrderBookForMarket(market.yesPrice);

  return <MarketDetailPageClient market={market} match={match} orderBook={orderBook} />;
}
