import { describe, expect, it } from "vitest";
import type { Market } from "@/lib/types";
import {
  extractSportsEntities,
  findBestMatchingMarket,
  suggestMarketFromNews,
} from "./sports-entity-index";

function makeMarket(overrides: Partial<Market>): Market {
  return {
    id: overrides.id ?? "mk-1",
    venue: overrides.venue ?? "polymarket",
    chain: "solana",
    sport: overrides.sport ?? "football",
    league: overrides.league ?? "Premier League",
    question: overrides.question ?? "Will Arsenal win the Premier League?",
    resolutionRule: "Resolves YES per official league result.",
    resolutionSource: "ESPN Official Box Score · SPARTA",
    yesPrice: 0.55,
    noPrice: 0.45,
    priceChange24h: 0.02,
    volume24h: overrides.volume24h ?? 10000,
    totalVolume: 50000,
    liquidity: overrides.liquidity ?? 15000,
    openInterest: 5000,
    closeAt: new Date(Date.now() + 86_400_000 * 3).toISOString(),
    createdAt: new Date().toISOString(),
    status: overrides.status ?? "open",
    sparkline: [0.5, 0.52, 0.55],
    creatorHandle: "sparta",
    creatorTier: "Verified",
    creatorFeeBps: 10,
    takerFeeBps: 50,
    ...overrides,
  };
}

describe("sports-entity-index", () => {
  it("respects word boundaries and strips diacritics", () => {
    const intl = extractSportsEntities("International football break brings city traffic delays");
    expect(intl.some((e) => e.id === "club-inter-milan")).toBe(false);
    expect(intl.some((e) => e.id === "club-man-city")).toBe(false);

    const matched = extractSportsEntities("Man City eye Barça star Lamine Yamal ahead of Inter clash");
    const ids = matched.map((e) => e.id);
    expect(ids).toContain("club-man-city");
    expect(ids).toContain("club-barcelona");
    expect(ids).toContain("foot-yamal");
    expect(ids).toContain("club-inter-milan");
  });

  it("matches markets ONLY when a canonical club or athlete matches in the same sport", () => {
    const arsenalMk = makeMarket({
      id: "mk-arsenal",
      sport: "football",
      question: "Will Arsenal win the Premier League?",
    });
    const cityMk = makeMarket({
      id: "mk-city",
      sport: "football",
      question: "Will Manchester City finish top 4 in the Premier League?",
    });
    const spursNbaMk = makeMarket({
      id: "mk-spurs-nba",
      sport: "basketball",
      league: "NBA",
      question: "Will San Antonio Spurs make the NBA Playoffs?",
    });
    const spursFootMk = makeMarket({
      id: "mk-spurs-foot",
      sport: "football",
      league: "Premier League",
      question: "Will Tottenham Hotspur finish top 4?",
    });

    // Competition-only headline must NOT attach a random club market
    const noEntityMatch = findBestMatchingMarket(
      "Premier League VAR protocol updated for next season",
      "Officials confirm semi-automated offside rollout",
      "football",
      [arsenalMk, cityMk]
    );
    expect(noEntityMatch).toBeUndefined();

    // Exact canonical club match (alias "Man City" -> "Manchester City")
    const cityMatch = findBestMatchingMarket(
      "Man City brace for Premier League hearing verdict",
      "Latest update on champions",
      "football",
      [arsenalMk, cityMk]
    );
    expect(cityMatch?.id).toBe("mk-city");

    // Strict same-sport check for ambiguous nickname "Spurs"
    const nbaSpursMatch = findBestMatchingMarket(
      "Spurs rookie Wembanyama dominates against Lakers",
      "Big night in San Antonio",
      "basketball",
      [spursFootMk, spursNbaMk]
    );
    expect(nbaSpursMatch?.id).toBe("mk-spurs-nba");
  });

  it("suggests crisp yes/no markets from breaking headlines", () => {
    const entities = extractSportsEntities("Man City face Premier League points deduction verdict");
    const draft = suggestMarketFromNews(
      "Man City face Premier League points deduction verdict",
      "football",
      entities
    );
    expect(draft.question).toContain("Manchester City");
    expect(draft.question).toContain("Premier League");
    expect(draft.league).toBe("Premier League");
    expect(draft.oracleAdapter).toBe("UMA Optimistic Oracle");
  });
});
