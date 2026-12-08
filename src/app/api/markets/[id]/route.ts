import { NextResponse } from "next/server";
import {
  PRICE_HISTORY_RANGES,
  type PriceHistoryRange,
  fetchLiveOrderBookForMarket,
  fetchPriceHistory,
  findLiveMarketById,
} from "@/lib/polymarket-live";
import type { MarketLiveResponse } from "@/lib/api-responses";

export const dynamic = "force-dynamic";

function isRange(value: string | null): value is PriceHistoryRange {
  return PRICE_HISTORY_RANGES.some((r) => r === value);
}

/** Recorded price history and the live order book for one market; both empty when the venue has none. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const range = new URL(req.url).searchParams.get("range") ?? "1d";
  if (!isRange(range)) {
    return NextResponse.json({ error: `range must be one of ${PRICE_HISTORY_RANGES.join(", ")}.` }, { status: 400 });
  }
  const market = await findLiveMarketById(decodeURIComponent((await params).id));
  if (!market) return NextResponse.json({ error: "Market not found." }, { status: 404 });

  const [history, book] = await Promise.all([fetchPriceHistory(market, range), fetchLiveOrderBookForMarket(market)]);
  const body: MarketLiveResponse = { range, history, book };
  return NextResponse.json(body, { headers: { "Cache-Control": "public, max-age=30" } });
}
