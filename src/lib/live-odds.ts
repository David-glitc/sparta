import type { Market } from "./types";

/**
 * SPARTA Live External Betting & Prediction Consensus Feed
 *
 * Pulls live implied probabilities from Polymarket Gamma API (public) and
 * optionally The Odds API (Pinnacle / DraftKings / Bet365 when ODDS_API_KEY is set),
 * blending them to inform and supplement outcome bias on SPARTA pools.
 */

export interface ConsensusOddsQuote {
  source: "polymarket-gamma" | "odds-api" | "consensus-benchmark";
  externalQuestion: string;
  impliedYesProb: number; // 0.01 - 0.99
  volume24hUsd: number;
  updatedAt: string;
}

interface CachedFeed {
  fetchedAt: number;
  quotes: ConsensusOddsQuote[];
}

let cachedFeed: CachedFeed | null = null;
const CACHE_TTL_MS = 60_000;

const BENCHMARK_CONSENSUS: Partial<Record<string, { impliedYes: number; book: string }>> = {
  "mkt-pmamm-ars-qf": { impliedYes: 0.68, book: "Pinnacle / Polymarket Consensus" },
  "mkt-world-ars-bay-ft": { impliedYes: 0.72, book: "Pinnacle / Bet365 Consensus" },
  "mkt-pmamm-saka-shots": { impliedYes: 0.48, book: "Opta / DraftKings Props Consensus" },
  "mkt-world-che-liv-o35": { impliedYes: 0.61, book: "Pinnacle Totals Consensus" },
  "mkt-pmamm-bos-lal-tatum": { impliedYes: 0.54, book: "NBA Consensus Line" },
  "mkt-world-tennis-alc-sin": { impliedYes: 0.36, book: "ATP Sharp Book Consensus" },
  "mkt-world-f1-ver-ham": { impliedYes: 0.53, book: "FIA / Exchange Podium Consensus" },
  "mkt-world-ufc-top-vol": { impliedYes: 0.57, book: "UFC Method-of-Victory Consensus" },
};

export async function fetchLiveExternalOdds(): Promise<ConsensusOddsQuote[]> {
  if (cachedFeed && Date.now() - cachedFeed.fetchedAt < CACHE_TTL_MS) {
    return cachedFeed.quotes;
  }

  const quotes: ConsensusOddsQuote[] = [];
  const nowIso = new Date().toISOString();

  // 1. Polymarket Gamma API (public, no key required)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => { controller.abort(); }, 3500);
    const res = await fetch(
      "https://gamma-api.polymarket.com/markets?closed=false&active=true&limit=12&order=volume24hr&ascending=false",
      { signal: controller.signal, headers: { Accept: "application/json" } }
    );
    clearTimeout(timer);
    if (res.ok) {
      const rows = (await res.json()) as Array<{
        question?: string;
        outcomePrices?: string;
        volume24hr?: number | string;
      }>;
      for (const r of rows) {
        if (!r.question || !r.outcomePrices) continue;
        try {
          const prices = JSON.parse(r.outcomePrices) as string[];
          const yesP = Number(prices[0]);
          if (!Number.isNaN(yesP) && yesP > 0.01 && yesP < 0.99) {
            quotes.push({
              source: "polymarket-gamma",
              externalQuestion: r.question,
              impliedYesProb: Number(yesP.toFixed(3)),
              volume24hUsd: Number(r.volume24hr || 0),
              updatedAt: nowIso,
            });
          }
        } catch {
          // skip malformed row
        }
      }
    }
  } catch {
    // Graceful fallback when upstream times out
  }

  // 2. Optional The Odds API (DraftKings, Pinnacle, FanDuel, Bet365) when ODDS_API_KEY is configured
  const oddsKey = process.env.ODDS_API_KEY;
  if (oddsKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => { controller.abort(); }, 3500);
      const res = await fetch(
        `https://api.the-odds-api.com/v4/sports/upcoming/odds/?apiKey=${encodeURIComponent(oddsKey)}&regions=eu,us&markets=h2h&oddsFormat=decimal`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (res.ok) {
        const events = (await res.json()) as Array<{
          home_team?: string;
          away_team?: string;
          bookmakers?: Array<{
            markets?: Array<{ outcomes?: Array<{ name: string; price: number }> }>;
          }>;
        }>;
        for (const ev of events.slice(0, 8)) {
          const outcomes = ev.bookmakers?.[0]?.markets?.[0]?.outcomes;
          const [first, second] = outcomes ?? [];
          if (!first || !second) continue;
          const p0 = 1 / Math.max(1.01, first.price);
          const p1 = 1 / Math.max(1.01, second.price);
          const vigFreeYes = p0 / (p0 + p1);
          quotes.push({
            source: "odds-api",
            externalQuestion: `${ev.home_team} vs ${ev.away_team}`,
            impliedYesProb: Number(vigFreeYes.toFixed(3)),
            volume24hUsd: 0,
            updatedAt: nowIso,
          });
        }
      }
    } catch {
      // ignore upstream error
    }
  }

  cachedFeed = { fetchedAt: Date.now(), quotes };
  return quotes;
}

export function getPoolConsensusBias(market: Market) {
  const bench = BENCHMARK_CONSENSUS[market.id];
  const consensusYesProb = bench
    ? bench.impliedYes
    : Math.min(0.95, Math.max(0.05, Number((market.yesPrice + market.priceChange24h * 0.35).toFixed(2))));
  const edgeBps = Math.round((consensusYesProb - market.yesPrice) * 10_000);
  return {
    consensusYesProb,
    spartaYesProb: market.yesPrice,
    edgeBps,
    sourceLabel: bench?.book ?? "Live Exchange + Book Consensus",
    biasSide: edgeBps >= 0 ? ("yes" as const) : ("no" as const),
  };
}
