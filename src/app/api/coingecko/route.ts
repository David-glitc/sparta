/**
 * SPARTA Server-Side CoinGecko Route (Superteam × CoinGecko Long-Tail)
 *
 * COINGECKO_API_KEY is strictly server-side (.env.local + wrangler secret).
 * Never exposed to the browser — no NEXT_PUBLIC_COINGECKO_* env vars.
 *
 * Fetches:
 *   - Live Solana & long-tail collateral prices (SOL, USDC, JUP, BONK, PYTH, WIF)
 *     with 24h change, 24h volume, and market cap
 *   - Sports Fan Tokens (PSG, BAR, CHZ, CITY, ACM, INTER, JUV, AFC)
 *   - Live Solana Onchain Trending Pools (DEX pairs, 24h volume, 24h price change)
 *
 * Uses 60s in-memory SWR caching to protect upstream quota.
 * Every response surface rendering this data must display "Data by CoinGecko API".
 */

import { type NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { asRecord, optionalNumber, optionalString } from "@/lib/json-guards";

const COINGECKO_PRO_BASE = "https://pro-api.coingecko.com/api/v3";
const COINGECKO_DEMO_BASE = "https://api.coingecko.com/api/v3";
const CACHE_TTL_MS = 60_000;
const STALE_TTL_MS = 5 * 60_000;

/** CoinGecko IDs for live collateral prices. */
const COLLATERAL_IDS = [
  "solana",
  "usd-coin",
  "jupiter",
  "bonk",
  "pyth-network",
  "wif",
] as const;

/** CoinGecko IDs for sports fan tokens (long-tail feed). */
const FAN_TOKEN_IDS = [
  "paris-saint-germain-fan-token",
  "fc-barcelona-fan-token",
  "chiliz",
  "manchester-city-fan-token",
  "ac-milan-fan-token",
  "inter-milan-fan-token",
  "juventus-fan-token",
  "arsenal-fan-token",
] as const;

interface SimplePriceEntry {
  usd: number;
  usd_24h_change: number;
  usd_24h_vol: number;
  usd_market_cap?: number;
}

interface TrendingPoolEntry {
  id: string;
  name: string;
  dex: string;
  baseTokenSymbol: string;
  quoteTokenSymbol: string;
  priceUsd: number;
  priceChange24h: number;
  volume24hUsd: number;
  reserveUsd: number;
  poolUrl: string;
}

interface CachedPulsePayload {
  ok: true;
  attribution: "Data by CoinGecko API";
  measuredAt: string;
  collateral: Record<string, SimplePriceEntry | null>;
  fanTokens: Record<string, SimplePriceEntry | null>;
  trendingPools: TrendingPoolEntry[];
}

let cachedPulse: { fetchedAt: number; payload: CachedPulsePayload } | null = null;
let inflightRefresh: Promise<CachedPulsePayload> | null = null;

function apiKey(req: NextRequest): string | undefined {
  return (
    process.env.COINGECKO_API_KEY ??
    req.headers.get("x-cg-pro-api-key") ??
    undefined
  );
}

function parseNumberish(value: unknown): number {
  const num = optionalNumber(value);
  if (num !== undefined) return num;
  const str = optionalString(value);
  if (str !== undefined) {
    const parsed = Number(str);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function parseSimplePriceMap(
  raw: unknown,
  ids: readonly string[]
): Record<string, SimplePriceEntry | null> {
  const root = asRecord(raw);
  const out: Record<string, SimplePriceEntry | null> = {};
  for (const id of ids) {
    const entry = asRecord(root[id]);
    const usd = optionalNumber(entry.usd);
    if (usd === undefined) {
      out[id] = null;
      continue;
    }
    out[id] = {
      usd,
      usd_24h_change: optionalNumber(entry.usd_24h_change) ?? 0,
      usd_24h_vol: optionalNumber(entry.usd_24h_vol) ?? 0,
      usd_market_cap: optionalNumber(entry.usd_market_cap),
    };
  }
  return out;
}

function parseTrendingPools(raw: unknown): TrendingPoolEntry[] {
  const root = asRecord(raw);
  const data = root.data;
  if (!Array.isArray(data)) return [];

  const pools: TrendingPoolEntry[] = [];
  for (const item of data.slice(0, 8)) {
    const row = asRecord(item);
    const attrs = asRecord(row.attributes);
    const rels = asRecord(row.relationships);
    const dexData = asRecord(asRecord(rels.dex).data);

    const id = optionalString(row.id) ?? optionalString(attrs.address) ?? "";
    const name = optionalString(attrs.name) ?? "";
    const address = optionalString(attrs.address) ?? "";
    if (!id || !name) continue;

    const parts = name.split("/").map((s) => s.trim());
    const baseTokenSymbol = parts[0] || name;
    const quoteTokenSymbol = (parts[1] || "SOL").split(" ")[0] || "SOL";
    const dex = optionalString(dexData.id) ?? "solana-dex";
    const priceChange = asRecord(attrs.price_change_percentage);
    const volumeUsd = asRecord(attrs.volume_usd);

    pools.push({
      id,
      name,
      dex,
      baseTokenSymbol,
      quoteTokenSymbol,
      priceUsd: parseNumberish(attrs.base_token_price_usd),
      priceChange24h: parseNumberish(priceChange.h24),
      volume24hUsd: parseNumberish(volumeUsd.h24),
      reserveUsd: parseNumberish(attrs.reserve_in_usd),
      poolUrl: address
        ? `https://www.geckoterminal.com/solana/pools/${encodeURIComponent(address)}`
        : "https://www.coingecko.com/en/api",
    });
  }
  return pools;
}

async function fetchCgJson(
  path: string,
  key: string,
  params: Record<string, string> = {}
): Promise<unknown> {
  const qs = new URLSearchParams(params).toString();
  const attempts: Array<{ base: string; header: string }> = [
    { base: COINGECKO_PRO_BASE, header: "x-cg-pro-api-key" },
    { base: COINGECKO_DEMO_BASE, header: "x-cg-demo-api-key" },
  ];
  let lastErr = "CoinGecko request failed";
  for (const attempt of attempts) {
    const url = `${attempt.base}${path}${qs ? `?${qs}` : ""}`;
    try {
      const res = await fetch(url, {
        headers: {
          [attempt.header]: key,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        return await res.json();
      }
      const body = await res.text().catch(() => "");
      lastErr = `CoinGecko ${path} HTTP ${res.status}${body ? `: ${body.slice(0, 180)}` : ""}`;
    } catch (err) {
      lastErr = err instanceof Error ? err.message : "CoinGecko request failed";
    }
  }
  throw new Error(lastErr);
}

async function fetchPulseFresh(key: string): Promise<CachedPulsePayload> {
  const [collateralRaw, fanTokensRaw, trendingPoolsRaw] = await Promise.all([
    fetchCgJson("/simple/price", key, {
      ids: COLLATERAL_IDS.join(","),
      vs_currencies: "usd",
      include_24h_change: "true",
      include_24h_vol: "true",
      include_market_cap: "true",
    }),
    fetchCgJson("/simple/price", key, {
      ids: FAN_TOKEN_IDS.join(","),
      vs_currencies: "usd",
      include_24h_change: "true",
      include_24h_vol: "true",
      include_market_cap: "true",
    }),
    fetchCgJson("/onchain/networks/solana/trending_pools", key, {
      page: "1",
    }).catch(() => null),
  ]);

  const payload: CachedPulsePayload = {
    ok: true,
    attribution: "Data by CoinGecko API",
    measuredAt: new Date().toISOString(),
    collateral: parseSimplePriceMap(collateralRaw, COLLATERAL_IDS),
    fanTokens: parseSimplePriceMap(fanTokensRaw, FAN_TOKEN_IDS),
    trendingPools: trendingPoolsRaw ? parseTrendingPools(trendingPoolsRaw) : [],
  };

  cachedPulse = { fetchedAt: Date.now(), payload };
  return payload;
}

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const rl = checkRateLimit(req, "coingecko", 30, 60_000);
  if (!rl.ok) {
    return NextResponse.json(
      { ok: false, error: "Rate limit exceeded. Try again shortly.", attribution: "Data by CoinGecko API" },
      { status: 429 }
    );
  }

  const key = apiKey(req);
  if (!key) {
    return NextResponse.json(
      {
        ok: false,
        attribution: "Data by CoinGecko API",
        error:
          "COINGECKO_API_KEY is not configured server-side. Set it in .env.local and via `wrangler secret put COINGECKO_API_KEY`.",
      },
      { status: 503 }
    );
  }

  const now = Date.now();
  const forceRefresh = req.nextUrl.searchParams.get("refresh") === "1";

  // Serve fresh cache immediately within 60s TTL
  if (!forceRefresh && cachedPulse && now - cachedPulse.fetchedAt < CACHE_TTL_MS) {
    return NextResponse.json(cachedPulse.payload, {
      headers: { "Cache-Control": "public, s-maxage=45, stale-while-revalidate=120" },
    });
  }

  // SWR: serve slightly stale cache immediately while refreshing in background
  if (!forceRefresh && cachedPulse && now - cachedPulse.fetchedAt < STALE_TTL_MS) {
    if (!inflightRefresh) {
      inflightRefresh = fetchPulseFresh(key).finally(() => {
        inflightRefresh = null;
      });
    }
    return NextResponse.json(cachedPulse.payload, {
      headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120" },
    });
  }

  try {
    const payload = await (inflightRefresh ??= fetchPulseFresh(key).finally(() => {
      inflightRefresh = null;
    }));
    return NextResponse.json(payload, {
      headers: { "Cache-Control": "public, s-maxage=45, stale-while-revalidate=120" },
    });
  } catch (err) {
    if (cachedPulse) {
      return NextResponse.json(cachedPulse.payload, {
        headers: { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=60" },
      });
    }
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "CoinGecko fetch failed",
        attribution: "Data by CoinGecko API",
      },
      { status: 502 }
    );
  }
}
