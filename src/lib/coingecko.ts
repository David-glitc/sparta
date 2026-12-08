/**
 * SPARTA CoinGecko client helper.
 *
 * Fetches live pricing from the server-side /api/coingecko route (which keeps
 * COINGECKO_API_KEY strictly server-side). Results are cached briefly to avoid
 * hammering the route on every re-render. Falls back to 185 if the route is
 * unavailable so the UI never breaks.
 */

import { asRecord, field, isRecord, optionalNumber } from "@/lib/json-guards";

export interface CoinGeckoPrice {
  usd: number;
  usd24hChange: number;
  usd24hVol: number;
}

export interface CoinGeckoSimplePrice {
  usd: number;
  usd_24h_change: number | null;
  usd_24h_vol: number | null;
}

/** /simple/price: one entry per coin id; coins without a USD price are left out. */
export function readSimplePrices(body: unknown): Partial<Record<string, CoinGeckoSimplePrice>> | undefined {
  if (!isRecord(body)) return undefined;
  const out: Partial<Record<string, CoinGeckoSimplePrice>> = {};
  for (const [id, entry] of Object.entries(body)) {
    const usd = optionalNumber(field(entry, "usd"));
    if (usd === undefined) continue;
    out[id] = {
      usd,
      usd_24h_change: optionalNumber(field(entry, "usd_24h_change")) ?? null,
      usd_24h_vol: optionalNumber(field(entry, "usd_24h_vol")) ?? null,
    };
  }
  return out;
}

const SOL_PRICE_FALLBACK = 185;
let solPriceCache: { value: number; fetchedAt: number } | null = null;
const SOL_PRICE_CACHE_TTL_MS = 60_000;

/** Fetch live SOL price in USD from /api/coingecko. Falls back to 185. */
export async function fetchSolPriceUsd(): Promise<number> {
  const now = Date.now();
  if (solPriceCache && now - solPriceCache.fetchedAt < SOL_PRICE_CACHE_TTL_MS) {
    return solPriceCache.value;
  }
  try {
    const res = await fetch("/api/coingecko", { cache: "no-store" });
    if (!res.ok) throw new Error(`CoinGecko route HTTP ${res.status}`);
    const data = await res.json();
    const usd = optionalNumber(asRecord(asRecord(asRecord(data).collateral).solana).usd);
    if (usd !== undefined && usd > 0) {
      solPriceCache = { value: usd, fetchedAt: now };
      return usd;
    }
  } catch {
    // fall through to fallback
  }
  return SOL_PRICE_FALLBACK;
}

/** Synchronous cached value (fallback 185). Use for initial render before load completes. */
export function getSolPriceUsdCached(): number {
  return solPriceCache?.value ?? SOL_PRICE_FALLBACK;
}
