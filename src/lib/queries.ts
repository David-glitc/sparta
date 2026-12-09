"use client";

import { useQuery } from "@tanstack/react-query";
import type { MarketLiveResponse, WalletResponse } from "@/lib/api-responses";
import { ownApiBody } from "@/lib/json-guards";
import type { LiveSportsNewsItem } from "@/lib/live-news";
import type { PriceHistoryRange } from "@/lib/polymarket-live";

export interface CoinGeckoTokenMetric {
  usd: number;
  usd_24h_change: number;
  usd_24h_vol: number;
  usd_market_cap?: number;
}

export interface CoinGeckoTrendingPool {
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

export interface CoinGeckoPulseResponse {
  ok: boolean;
  attribution: string;
  measuredAt: string;
  collateral: Record<string, CoinGeckoTokenMetric | null>;
  fanTokens: Record<string, CoinGeckoTokenMetric | null>;
  trendingPools: CoinGeckoTrendingPool[];
  error?: string;
}

export interface LiveNewsResponse {
  ok: boolean;
  updatedAt: string;
  count: number;
  sources: string[];
  items: LiveSportsNewsItem[];
}

export function useMarketDetailsQuery(marketId: string, range: PriceHistoryRange) {
  return useQuery<Partial<MarketLiveResponse>>({
    queryKey: ["market-details", marketId, range],
    enabled: Boolean(marketId),
    queryFn: async ({ signal }) => {
      const res = await fetch(
        `/api/markets/${encodeURIComponent(marketId)}?range=${encodeURIComponent(range)}`,
        { signal }
      );
      if (!res.ok) {
        return {
          range,
          history: [],
        };
      }
      return ownApiBody<MarketLiveResponse>(await res.json());
    },
  });
}

export function useCoinGeckoPulseQuery() {
  return useQuery<Partial<CoinGeckoPulseResponse>>({
    queryKey: ["coingecko-pulse"],
    staleTime: 45_000,
    queryFn: async ({ signal }) => {
      const res = await fetch("/api/coingecko", { signal });
      const body = ownApiBody<CoinGeckoPulseResponse>(
        await res.json().catch(() => null)
      );
      if (!res.ok && !body.error) {
        return {
          ...body,
          ok: false,
          attribution: "Data by CoinGecko API",
          error: `CoinGecko route HTTP ${res.status}`,
        };
      }
      return body;
    },
  });
}

export function useLiveNewsQuery(enabled = true) {
  return useQuery<Partial<LiveNewsResponse>>({
    queryKey: ["live-news"],
    enabled,
    refetchInterval: 25_000,
    queryFn: async ({ signal }) => {
      const res = await fetch("/api/news", { signal });
      if (!res.ok) {
        throw new Error(`Live news HTTP ${res.status}`);
      }
      return ownApiBody<LiveNewsResponse>(await res.json());
    },
  });
}

export function useSolanaWalletQuery(address: string | undefined) {
  return useQuery<Partial<WalletResponse>>({
    queryKey: ["solana-wallet", address ?? ""],
    enabled: Boolean(address),
    staleTime: 15_000,
    queryFn: async ({ signal }) => {
      if (!address) {
        return { ok: false, error: "No wallet address" };
      }
      const res = await fetch(
        `/api/solana?address=${encodeURIComponent(address)}`,
        { signal }
      );
      if (!res.ok) {
        return { ok: false, error: `Solana wallet HTTP ${res.status}` };
      }
      return ownApiBody<WalletResponse>(await res.json());
    },
  });
}
