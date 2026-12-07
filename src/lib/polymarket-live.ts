import { getSpartaState } from "@/lib/store";
import { getDb, stmt } from "@/server/db";
import type { Market, Match, OrderBook, OrderBookLevel, SportKey } from "@/lib/types";

interface GammaMarket {
  id: string;
  question?: string;
  slug?: string;
  conditionId?: string;
  outcomes?: string;
  outcomePrices?: string;
  clobTokenIds?: string;
  volume24hr?: number | string;
  volumeNum?: number | string;
  volume?: number | string;
  liquidityNum?: number | string;
  liquidity?: number | string;
  endDate?: string;
  description?: string;
  active?: boolean;
  closed?: boolean;
  acceptingOrders?: boolean;
}

interface GammaEvent {
  id: string;
  title?: string;
  slug?: string;
  volume24hr?: number | string;
  liquidity?: number | string;
  endDate?: string;
  markets?: GammaMarket[];
}

interface ClobBookResponse {
  bids?: Array<{ price: string; size: string }>;
  asks?: Array<{ price: string; size: string }>;
  last_trade_price?: string;
}

let cachedPolymarkets: { fetchedAt: number; markets: Market[] } | null = null;
const POLY_CACHE_TTL_MS = 60_000;

function inferSportFromText(text: string): Exclude<SportKey, "all"> {
  const t = text.toLowerCase();
  if (
    t.includes("nba") ||
    t.includes("wnba") ||
    t.includes("basketball") ||
    t.includes("lakers") ||
    t.includes("celtics") ||
    t.includes("warriors") ||
    t.includes("knicks")
  ) {
    return "basketball";
  }
  if (
    t.includes("f1") ||
    t.includes("formula 1") ||
    t.includes("grand prix") ||
    t.includes("nascar") ||
    t.includes("motogp") ||
    t.includes("verstappen")
  ) {
    return "motorsport";
  }
  if (
    t.includes("tennis") ||
    t.includes("atp") ||
    t.includes("wta") ||
    t.includes("wimbledon") ||
    t.includes("alcaraz") ||
    t.includes("sinner") ||
    t.includes("djokovic") ||
    t.includes("soma bay")
  ) {
    return "tennis";
  }
  if (
    t.includes("counter-strike") ||
    t.includes("cs2") ||
    t.includes("dota") ||
    t.includes("valorant") ||
    t.includes("league of legends") ||
    t.includes("ufc") ||
    t.includes("mma") ||
    t.includes("boxing") ||
    t.includes("esports") ||
    t.includes("pgl") ||
    t.includes("dreamleague")
  ) {
    return "esports";
  }
  return "football";
}

function inferLeagueFromTitle(title: string, sport: Exclude<SportKey, "all">): string {
  const t = title.toLowerCase();
  if (t.includes("premier league") || t.includes("epl")) return "Premier League";
  if (t.includes("champions league") || t.includes("ucl")) return "Champions League";
  if (t.includes("la liga")) return "La Liga";
  if (t.includes("serie a")) return "Serie A";
  if (t.includes("bundesliga")) return "Bundesliga";
  if (t.includes("nba")) return "NBA";
  if (t.includes("counter-strike")) return "CS2 · PGL Major";
  if (t.includes("dota 2")) return "Dota 2 · DreamLeague";
  if (t.includes("ufc")) return "UFC";
  if (t.includes("formula 1") || t.includes("f1")) return "Formula 1";
  if (t.includes("atp") || t.includes("wta") || t.includes("tennis") || t.includes("soma bay")) {
    return "ATP / WTA Tour";
  }
  const defaults: Record<Exclude<SportKey, "all">, string> = {
    football: "Football",
    basketball: "NBA",
    tennis: "ATP / WTA",
    motorsport: "Formula 1",
    esports: "Esports & Combat",
  };
  return defaults[sport];
}

function parseJsonArray(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export async function fetchLivePolymarketSportsMarkets(): Promise<Market[]> {
  if (cachedPolymarkets && Date.now() - cachedPolymarkets.fetchedAt < POLY_CACHE_TTL_MS) {
    return cachedPolymarkets.markets;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(
      "https://gamma-api.polymarket.com/events?active=true&closed=false&tag_slug=sports&limit=24&order=volume24hr&ascending=false",
      {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      }
    );
    clearTimeout(timer);

    if (!res.ok) return cachedPolymarkets?.markets ?? [];
    const events = (await res.json()) as GammaEvent[];
    if (!Array.isArray(events)) return cachedPolymarkets?.markets ?? [];

    const liveMarkets: Market[] = [];
    const nowIso = new Date().toISOString();

    for (const ev of events) {
      const subMarkets = Array.isArray(ev.markets) ? ev.markets : [];
      // Pick up to 2 highest-volume active markets per event for rich variety
      const candidates = subMarkets
        .filter((m) => m.active !== false && m.closed !== true && m.acceptingOrders !== false)
        .sort((a, b) => Number(b.volume24hr || 0) - Number(a.volume24hr || 0));

      let pickedForEvent = 0;
      for (const m of candidates) {
        if (pickedForEvent >= 1 && liveMarkets.length >= 16) break;
        const prices = parseJsonArray(m.outcomePrices).map(Number);
        const tokenIds = parseJsonArray(m.clobTokenIds);
        const yesPrice = prices[0];
        if (
          !m.id ||
          !m.question ||
          tokenIds.length === 0 ||
          Number.isNaN(yesPrice) ||
          yesPrice <= 0.015 ||
          yesPrice >= 0.985
        ) {
          continue;
        }

        const clampedYes = Number(yesPrice.toFixed(2));
        const clampedNo = Number((1 - clampedYes).toFixed(2));
        const sport = inferSportFromText(`${ev.title ?? ""} ${m.question}`);
        const league = inferLeagueFromTitle(ev.title ?? m.question, sport);
        const vol24 = Number(m.volume24hr || 0);
        const totalVol = Number(m.volumeNum || m.volume || vol24 || 0);
        const liq = Number(m.liquidityNum || m.liquidity || 0);

        liveMarkets.push({
          id: `pm-${m.id}`,
          venue: "polymarket",
          chain: "polygon",
          sport,
          league,
          question: m.question,
          resolutionRule:
            (m.description ?? "").trim().slice(0, 260) ||
            "Resolves via Polymarket UMA Optimistic Oracle based on official league results.",
          resolutionSource: "Polymarket CLOB · Official Result",
          yesPrice: clampedYes,
          noPrice: clampedNo,
          priceChange24h: 0,
          volume24h: Math.round(vol24),
          totalVolume: Math.round(totalVol),
          liquidity: Math.round(liq),
          openInterest: Math.round(liq * 0.85),
          closeAt: m.endDate || ev.endDate || new Date(Date.now() + 86400_000 * 3).toISOString(),
          createdAt: nowIso,
          status: "open",
          sparkline: [clampedYes, clampedYes, clampedYes, clampedYes, clampedYes],
          creatorHandle: "polymarket",
          creatorTier: "Venue",
          creatorFeeBps: 10,
          takerFeeBps: 50,
          clobTokenId: tokenIds[0],
          noClobTokenId: tokenIds[1],
          polymarketSlug: m.slug || ev.slug,
        });

        pickedForEvent += 1;
        if (pickedForEvent >= 1) break;
      }
      if (liveMarkets.length >= 18) break;
    }

    if (liveMarkets.length > 0) {
      cachedPolymarkets = { fetchedAt: Date.now(), markets: liveMarkets };
    }
    return liveMarkets;
  } catch {
    return cachedPolymarkets?.markets ?? [];
  }
}

export async function fetchLaunchedPmAmmMarkets(): Promise<Market[]> {
  const db = getDb();
  if (!db) return [];
  try {
    const rows = await db.all<{
      id: string;
      sport: string;
      league: string;
      question: string;
      yes_price: number;
      liquidity_usd: number;
      creator_handle: string;
      program_id: string;
      oracle_adapter?: string | null;
      close_at?: string | null;
      created_at: string;
    }>(
      stmt(
        `SELECT id, sport, league, question, yes_price, liquidity_usd, creator_handle, program_id, oracle_adapter, close_at, created_at
         FROM sparta_pmamm_markets
         ORDER BY created_at DESC
         LIMIT 40`
      )
    );
    return rows.map((r) => {
      const y = Math.min(0.95, Math.max(0.05, Number(r.yes_price) || 0.5));
      const liq = Math.max(500, Number(r.liquidity_usd) || 5000);
      const oracle = r.oracle_adapter || "ESPN Official Box Score";
      return {
        id: r.id,
        venue: "pm-amm",
        chain: "solana",
        sport: (r.sport as Exclude<SportKey, "all">) || "football",
        league: r.league || "SPARTA pm-AMM",
        question: r.question,
        resolutionRule: `Resolves on Solana Devnet via SPARTA pm-AMM using verified oracle adapter: ${oracle}.`,
        resolutionSource: `${oracle} · SPARTA pm-AMM`,
        yesPrice: Number(y.toFixed(2)),
        noPrice: Number((1 - y).toFixed(2)),
        priceChange24h: 0,
        volume24h: 0,
        totalVolume: 0,
        liquidity: liq,
        openInterest: 0,
        closeAt: r.close_at || new Date(Date.now() + 86400_000 * 3).toISOString(),
        createdAt: r.created_at,
        status: "open",
        sparkline: [y, y, y, y, y],
        creatorHandle: r.creator_handle || "sparta_trader",
        creatorTier: "Verified",
        creatorFeeBps: 10,
        takerFeeBps: 50,
        pmAmm: {
          programId: r.program_id || "EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV",
          isDynamic: true,
          liquidityL: Math.round(liq * 0.6),
          initialL: Math.round(liq * 0.6),
          yesReserve: Math.round(liq * 0.5),
          noReserve: Math.round(liq * 0.5),
          collateralReserve: liq,
          feeBps: 50,
          phase: "trading",
          onChain: true,
        },
      };
    });
  } catch {
    return [];
  }
}

export async function getAllLiveMarkets(): Promise<Market[]> {
  const [launched, poly] = await Promise.all([
    fetchLaunchedPmAmmMarkets(),
    fetchLivePolymarketSportsMarkets(),
  ]);
  const combined = [...launched, ...poly];
  if (combined.length > 0) {
    return combined;
  }
  return getSpartaState().markets;
}

export async function findLiveMarketById(id: string): Promise<Market | undefined> {
  const [launched, poly] = await Promise.all([
    fetchLaunchedPmAmmMarkets(),
    fetchLivePolymarketSportsMarkets(),
  ]);
  const fromLaunched = launched.find((m) => m.id === id);
  if (fromLaunched) return fromLaunched;
  const fromPoly = poly.find((m) => m.id === id);
  if (fromPoly) return fromPoly;
  return getSpartaState().markets.find((m) => m.id === id);
}

export async function fetchLiveOrderBookForMarket(market: Market): Promise<OrderBook> {
  if (!market.clobTokenId) {
    return {
      bids: [],
      asks: [],
      spreadBps: 0,
      depthAt2Pct: 0,
      lastTrade: market.yesPrice,
      source: "unavailable",
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `https://clob.polymarket.com/book?token_id=${encodeURIComponent(market.clobTokenId)}`,
      {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      }
    );
    clearTimeout(timer);

    if (!res.ok) {
      return {
        bids: [],
        asks: [],
        spreadBps: 0,
        depthAt2Pct: 0,
        lastTrade: market.yesPrice,
        source: "unavailable",
        tokenId: market.clobTokenId,
      };
    }

    const data = (await res.json()) as ClobBookResponse;
    const rawBids: OrderBookLevel[] = (data.bids ?? [])
      .map((b) => ({
        price: Number(b.price),
        size: Math.round(Number(b.size) * Number(b.price)),
      }))
      .filter((b) => !Number.isNaN(b.price) && !Number.isNaN(b.size) && b.size > 0)
      .sort((a, b) => b.price - a.price)
      .slice(0, 8);

    const rawAsks: OrderBookLevel[] = (data.asks ?? [])
      .map((a) => ({
        price: Number(a.price),
        size: Math.round(Number(a.size) * Number(a.price)),
      }))
      .filter((a) => !Number.isNaN(a.price) && !Number.isNaN(a.size) && a.size > 0)
      .sort((a, b) => a.price - b.price)
      .slice(0, 8);

    const bestBid = rawBids[0]?.price ?? market.yesPrice;
    const bestAsk = rawAsks[0]?.price ?? market.yesPrice;
    const spreadBps =
      rawBids.length > 0 && rawAsks.length > 0
        ? Math.max(0, Math.round((bestAsk - bestBid) * 10_000))
        : 0;
    const mid = (bestBid + bestAsk) / 2;
    const depthAt2Pct = Math.round(
      rawBids.filter((b) => b.price >= mid - 0.02).reduce((s, l) => s + l.size, 0) +
        rawAsks.filter((a) => a.price <= mid + 0.02).reduce((s, l) => s + l.size, 0)
    );
    const parsedLast = Number(data.last_trade_price);

    return {
      bids: rawBids,
      asks: rawAsks,
      spreadBps,
      depthAt2Pct,
      lastTrade: !Number.isNaN(parsedLast) && parsedLast > 0 ? parsedLast : market.yesPrice,
      source: "polymarket-clob",
      tokenId: market.clobTokenId,
    };
  } catch {
    return {
      bids: [],
      asks: [],
      spreadBps: 0,
      depthAt2Pct: 0,
      lastTrade: market.yesPrice,
      source: "unavailable",
      tokenId: market.clobTokenId,
    };
  }
}

export function matchMarketToFixture(market: Market, matches: Match[]): Match | undefined {
  if (market.matchId) {
    const exact = matches.find((m) => m.id === market.matchId);
    if (exact) return exact;
  }
  const q = market.question.toLowerCase();
  return matches.find((m) => {
    const homeTerms = [m.home.name, m.home.shortName]
      .filter((t) => t && t.length >= 4)
      .map((t) => t.toLowerCase());
    const awayTerms = [m.away.name, m.away.shortName]
      .filter((t) => t && t.length >= 4)
      .map((t) => t.toLowerCase());
    return homeTerms.some((t) => q.includes(t)) || awayTerms.some((t) => q.includes(t));
  });
}
