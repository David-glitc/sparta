import { getSpartaState } from "@/lib/store";
import { getDb, stmt } from "@/server/db";
import type { Market, Match, OrderBook, OrderBookLevel, SportKey } from "@/lib/types";
import { asMarketSport } from "@/lib/sport-keys";
import { asRecord } from "@/lib/json-guards";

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

const NON_SOCCER_EXCLUDED_TERMS = [
  "nfl",
  "super bowl",
  "touchdown",
  "two-point",
  "quarterback",
  "passing yards",
  "rushing yards",
  "receiving yards",
  "field goal",
  "seahawks",
  "eagles",
  "cardinals",
  "chiefs",
  "49ers",
  "cowboys",
  "ravens",
  "bills",
  "packers",
  "lions",
  "patriots",
  "steelers",
  "bengals",
  "dolphins",
  "chargers",
  "broncos",
  "raiders",
  "texans",
  "colts",
  "jaguars",
  "titans",
  "browns",
  "jets",
  "commanders",
  "bears",
  "vikings",
  "falcons",
  "panthers",
  "saints",
  "buccaneers",
  "rams",
  "ncaaf",
  "college football",
  "american football",
  "mlb",
  "baseball",
  "world series",
  "home run",
  "nhl",
  "hockey",
  "stanley cup",
  "pga",
  "golf",
];

const BASKETBALL_TERMS = [
  "nba",
  "wnba",
  "ncaab",
  "basketball",
  "euroleague",
  "lakers",
  "celtics",
  "warriors",
  "knicks",
  "thunder",
  "nuggets",
  "bucks",
  "mavericks",
  "76ers",
  "sixers",
  "cavaliers",
  "clippers",
  "timberwolves",
  "san antonio",
  "rockets",
  "grizzlies",
  "pacers",
  "pelicans",
  "blazers",
];

const MOTORSPORT_TERMS = [
  "f1",
  "formula 1",
  "grand prix",
  "nascar",
  "motogp",
  "indycar",
  "verstappen",
  "leclerc",
  "norris",
  "piastri",
  "ferrari",
  "mclaren",
  "red bull racing",
];

const TENNIS_TERMS = [
  "tennis",
  "atp",
  "wta",
  "wimbledon",
  "roland garros",
  "french open",
  "australian open",
  "alcaraz",
  "sinner",
  "djokovic",
  "zverev",
  "swiatek",
  "sabalenka",
  "soma bay",
];

const ESPORTS_COMBAT_TERMS = [
  "counter-strike",
  "cs2",
  "dota",
  "valorant",
  "league of legends",
  "ufc",
  "mma",
  "boxing",
  "esports",
  "pgl",
  "dreamleague",
  "fight night",
];

const SOCCER_FOOTBALL_TERMS = [
  "soccer",
  "premier league",
  "epl",
  "champions league",
  "ucl",
  "europa league",
  "conference league",
  "la liga",
  "serie a",
  "bundesliga",
  "ligue 1",
  "mls",
  "fa cup",
  "carabao",
  "copa del rey",
  "copa america",
  "world cup",
  "fifa",
  "uefa",
  "eredivisie",
  "liga mx",
  "brasileirao",
  "arsenal",
  "chelsea",
  "liverpool",
  "manchester",
  "man city",
  "man utd",
  "tottenham",
  "hotspur",
  "newcastle",
  "aston villa",
  "west ham",
  "brighton",
  "everton",
  "fulham",
  "brentford",
  "crystal palace",
  "nottingham forest",
  "real madrid",
  "barcelona",
  "atletico",
  "sevilla",
  "villarreal",
  "bayern",
  "dortmund",
  "leverkusen",
  "leipzig",
  "inter milan",
  "ac milan",
  "juventus",
  "napoli",
  "roma",
  "lazio",
  "atalanta",
  "psg",
  "paris saint",
  "marseille",
  "lyon",
  "monaco",
  "benfica",
  "porto",
  "sporting cp",
  "ajax",
  "psv",
  "galatasaray",
  "fenerbahce",
  "inter miami",
  "clean sheet",
  "both teams to score",
  "btts",
  "relegated",
  "golden boot",
  "ballon d'or",
  "haaland",
  "mbappe",
  "vinicius",
  "salah",
  "saka",
  "yamal",
  "bellingham",
  "messi",
  "ronaldo",
  " fc",
  "fc ",
];

function inferSportFromText(text: string): Exclude<SportKey, "all"> | null {
  const t = text.toLowerCase();
  if (NON_SOCCER_EXCLUDED_TERMS.some((term) => t.includes(term))) {
    return null;
  }
  if (BASKETBALL_TERMS.some((term) => t.includes(term))) {
    return "basketball";
  }
  if (MOTORSPORT_TERMS.some((term) => t.includes(term))) {
    return "motorsport";
  }
  if (TENNIS_TERMS.some((term) => t.includes(term))) {
    return "tennis";
  }
  if (ESPORTS_COMBAT_TERMS.some((term) => t.includes(term))) {
    return "esports";
  }
  if (SOCCER_FOOTBALL_TERMS.some((term) => t.includes(term))) {
    return "football";
  }
  return null;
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
    const timer = setTimeout(() => { controller.abort(); }, 4500);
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
        // A missing price reads as NaN, which the check below rejects.
        const yesPrice = prices[0] ?? Number.NaN;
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
        if (!sport) {
          continue;
        }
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

function toCleanMarketSlug(question: string, rawId: string): string {
  if (!rawId.startsWith("pmamm-")) return rawId;
  const suffixMatch = rawId.match(/([a-z0-9]{2,6})$/i);
  const suffix = suffixMatch?.[1]?.toLowerCase() ?? "live";
  const base = question
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 44)
    .replace(/-$/, "");
  return base ? `${base}-${suffix}` : `market-${suffix}`;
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
      const y = Math.min(0.95, Math.max(0.05, r.yes_price || 0.5));
      const liq = Math.max(500, r.liquidity_usd || 5000);
      const oracle = r.oracle_adapter || "ESPN Official Box Score";
      const cleanId = toCleanMarketSlug(r.question, r.id);
      const numSuffix = r.id.match(/-(\d+)$/);
      const onChainMarketId = numSuffix ? Number(numSuffix[1]) : undefined;
      const cleanLeague = (r.league || "SPARTA Live")
        .replace(/pm-?amm/gi, "Live")
        .replace(/On-Chain Devnet Pool/gi, "Live")
        .trim() || "SPARTA Live";
      return {
        id: cleanId,
        venue: "pm-amm",
        chain: "solana",
        sport: asMarketSport(r.sport) ?? "football",
        league: cleanLeague,
        question: r.question,
        resolutionRule: `Resolves automatically using verified ${oracle} results.`,
        resolutionSource: `${oracle} · SPARTA`,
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
          marketId: onChainMarketId,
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
  const legacySuffix = id.startsWith("pmamm-") ? id.match(/([a-z0-9]{2,6})$/i)?.[1]?.toLowerCase() : null;
  const fromLaunched = launched.find(
    (m) => m.id === id || (legacySuffix ? m.id.endsWith(`-${legacySuffix}`) : false)
  );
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
    const timer = setTimeout(() => { controller.abort(); }, 3500);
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

export const PRICE_HISTORY_RANGES = ["1h", "6h", "1d", "1w", "max"] as const;
export type PriceHistoryRange = (typeof PRICE_HISTORY_RANGES)[number];

export interface PricePoint {
  /** Unix time in seconds. */
  t: number;
  /** YES price, 0 to 1. */
  p: number;
}

// Points per range: about 60 per chart keeps the line readable and the response small.
const FIDELITY_MINUTES: Record<PriceHistoryRange, number> = { "1h": 1, "6h": 5, "1d": 30, "1w": 180, max: 1440 };

/**
 * Recorded YES prices for a Polymarket market from the CLOB. Returns [] when the market has no
 * CLOB token or the CLOB doesn't answer: callers show "no history" rather than drawing a guess.
 */
export async function fetchPriceHistory(market: Market, range: PriceHistoryRange): Promise<PricePoint[]> {
  if (!market.clobTokenId) return [];
  const url =
    `https://clob.polymarket.com/prices-history?market=${encodeURIComponent(market.clobTokenId)}` +
    `&interval=${range}&fidelity=${String(FIDELITY_MINUTES[range])}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000), headers: { Accept: "application/json" } });
    if (!res.ok) return [];
    const history = asRecord(await res.json()).history;
    if (!Array.isArray(history)) return [];
    return history.flatMap((row): PricePoint[] => {
      const { t, p } = asRecord(row);
      return typeof t === "number" && typeof p === "number" && p >= 0 && p <= 1 ? [{ t, p }] : [];
    });
  } catch {
    return [];
  }
}
