import type { SportKey } from "@/lib/types";

/** A sport a market or a feed item belongs to ("all" is only a filter). */
export type MarketSport = Exclude<SportKey, "all">;

export const MARKET_SPORTS: readonly MarketSport[] = ["football", "basketball", "tennis", "motorsport", "esports"];

/** The value as a MarketSport when it is one, for strings read from requests or D1. */
export function asMarketSport(value: unknown): MarketSport | undefined {
  return MARKET_SPORTS.find((s) => s === value);
}
