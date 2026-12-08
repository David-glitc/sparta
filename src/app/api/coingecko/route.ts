/**
 * SPARTA Server-Side CoinGecko Route (Superteam × CoinGecko Long-Tail)
 *
 * COINGECKO_API_KEY is strictly server-side (.env.local + wrangler secret).
 * Never exposed to the browser — no NEXT_PUBLIC_COINGECKO_* env vars.
 *
 * Fetches:
 *   - Live Solana & long-tail collateral prices (SOL, USDC, JUP, BONK, PYTH, WIF)
 *   - Sports Fan Tokens (CHZ, BAR, PSG, CITY, ACM, JUV) correlated with match odds
 *
 * Every response surface rendering this data must display "Data by CoinGecko API".
 */

import { type NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { type Reader } from "@/lib/json-guards";
import { readSimplePrices } from "@/lib/coingecko";

const COINGECKO_BASE = "https://api.coingecko.com/api/v3";

/** CoinGecko IDs for live collateral prices. */
const COLLATERAL_IDS = [
  "solana",
  "usd-coin",
  "jupiter",
  "bonk",
  "pyth-network",
  "wif",
];

/** CoinGecko IDs for sports fan tokens (long-tail feed). */
const FAN_TOKEN_IDS = [
  "chiliz",
  "fc-barcelona-fan-token",
  "paris-saint-germain-fan-token",
  "manchester-city-fan-token",
  "arsenal-fan-token",
  "ac-milan-fan-token",
  "juventus-fan-token",
];

function apiKey(req: NextRequest): string | undefined {
  return (
    process.env.COINGECKO_API_KEY ??
    req.headers.get("x-cg-pro-api-key") ??
    undefined
  );
}

async function fetchCg<T>(
  path: string,
  key: string,
  params: Record<string, string>,
  read: Reader<T>
): Promise<T> {
  const qs = new URLSearchParams(params).toString();
  const attempts: Array<{ base: string; header: string }> = [
    { base: "https://pro-api.coingecko.com/api/v3", header: "x-cg-pro-api-key" },
    { base: COINGECKO_BASE, header: "x-cg-demo-api-key" },
  ];
  let lastErr = "CoinGecko request failed";
  for (const attempt of attempts) {
    const url = `${attempt.base}${path}${qs ? `?${qs}` : ""}`;
    const res = await fetch(url, {
      headers: {
        [attempt.header]: key,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const body = read(await res.json());
      if (body !== undefined) return body;
      lastErr = `CoinGecko ${path} answered with an unexpected body`;
      continue;
    }
    const body = await res.text().catch(() => "");
    lastErr = `CoinGecko ${path} HTTP ${res.status}${body ? `: ${body.slice(0, 180)}` : ""}`;
  }
  throw new Error(lastErr);
}

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const rl = checkRateLimit(req, "coingecko", 30, 60_000);
  if (!rl.ok) {
    return NextResponse.json({ error: "Rate limit exceeded. Try again shortly." }, { status: 429 });
  }

  const key = apiKey(req);
  if (!key) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "COINGECKO_API_KEY is not configured server-side. Set it in .env.local and via `wrangler secret put COINGECKO_API_KEY`.",
      },
      { status: 503 }
    );
  }

  try {
    const [collateral, fanTokens] = await Promise.all([
      fetchCg(
        "/simple/price",
        key,
        {
          ids: COLLATERAL_IDS.join(","),
          vs_currencies: "usd",
          include_24h_change: "true",
          include_24h_vol: "true",
        },
        readSimplePrices
      ),
      fetchCg(
        "/simple/price",
        key,
        {
          ids: FAN_TOKEN_IDS.join(","),
          vs_currencies: "usd",
          include_24h_change: "true",
          include_24h_vol: "true",
        },
        readSimplePrices
      ),
    ]);

    return NextResponse.json({
      ok: true,
      attribution: "Data by CoinGecko API",
      measuredAt: new Date().toISOString(),
      collateral: Object.fromEntries(
        COLLATERAL_IDS.map((id) => [id, collateral[id] ?? null])
      ),
      fanTokens: Object.fromEntries(
        FAN_TOKEN_IDS.map((id) => [id, fanTokens[id] ?? null])
      ),
    });
  } catch (err) {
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
