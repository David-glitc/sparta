import { type Market, type OrderBook, type VenueAdapter, type VenueCapabilities, type VenueId } from "./types";
import { quotePmAmmTrade } from "./pm-amm-math";
import { PM_AMM_PROGRAM_ID, WORLD_PREDICT_PROGRAM_ID } from "./pm-amm-solana";

/**
 * SPARTA Venue Abstraction (Spec Section 10: "One interface, many books.")
 *
 * Active Solana Venues:
 *  1. PREDICT Spark pm-AMM (Solana Devnet) — powers The Forge Creator Markets
 *  2. World (world.xyz / prediCt on Solana Mainnet) — liquid sports markets
 *
 * Coming Soon:
 *  3. Polymarket CLOB (Polygon)
 *  4. Kalshi (Regulated Event Contracts)
 */

export const VENUE_CAPABILITIES: Record<VenueId, VenueCapabilities> = {
  "pm-amm": {
    id: "pm-amm",
    name: "PREDICT Spark pm-AMM",
    shortName: "pm-AMM",
    chain: "solana",
    network: "Solana Devnet",
    status: "live",
    tagline: "Gaussian invariant AMM + Commitment Vaults for creator markets",
    mechanism: "Gaussian pm-AMM (Dynamic LVR-protected curve)",
    settlement: "USDG (Token-2022) · On-chain Solana",
    programId: PM_AMM_PROGRAM_ID.toBase58(),
    instantCreate: true,
    fees: "pm-amm",
    creatorFeeBps: 10,
    docsUrl: "https://github.com/EwanSpark/pmAMM",
  },
  world: {
    id: "world",
    name: "World",
    shortName: "World",
    chain: "solana",
    network: "Solana Mainnet",
    status: "live",
    tagline: "Solana-native prediction venue with Chainlink CRE settlement",
    mechanism: "prediCt split/merge + RFQ Makers (JanusFI / BisonFI)",
    settlement: "CASH (Token-2022) · Automated Chainlink resolution",
    programId: WORLD_PREDICT_PROGRAM_ID.toBase58(),
    instantCreate: false,
    fees: "venue",
    creatorFeeBps: 0,
    docsUrl: "https://world.xyz",
  },
  polymarket: {
    id: "polymarket",
    name: "Polymarket CLOB",
    shortName: "Polymarket",
    chain: "polygon",
    network: "Polygon PoS",
    status: "live",
    tagline: "Live Polymarket sports markets & real-time CLOB depth",
    mechanism: "Hybrid CLOB + Conditional Token Framework (ERC-1155)",
    settlement: "USDC on Polygon",
    instantCreate: false,
    fees: "partner",
    creatorFeeBps: 10,
    docsUrl: "https://docs.polymarket.com",
  },
  kalshi: {
    id: "kalshi",
    name: "Kalshi",
    shortName: "Kalshi",
    chain: "regulated",
    network: "CFTC-Regulated Exchange",
    status: "coming_soon",
    tagline: "Regulated USD event contracts (Phase 3 cross-venue)",
    mechanism: "Regulated Central Limit Order Book",
    settlement: "USD · Regulated clearinghouse",
    instantCreate: false,
    fees: "partner",
    creatorFeeBps: 0,
    docsUrl: "https://kalshi.com",
  },
};

function emptyOrderBook(market: Market): OrderBook {
  return {
    bids: [],
    asks: [],
    spreadBps: 0,
    depthAt2Pct: 0,
    lastTrade: market.yesPrice,
    source: "unavailable",
  };
}

export const pmAmmAdapter: VenueAdapter = {
  capabilities: VENUE_CAPABILITIES["pm-amm"],
  getOrderBook: emptyOrderBook,
  quoteOrder(market, outcome, amountUsd) {
    const L = market.pmAmm?.liquidityL ?? Math.max(market.liquidity * 0.6, 500);
    const quote = quotePmAmmTrade({
      outcome,
      collateralIn: amountUsd,
      currentYesPrice: market.yesPrice,
      L,
      feeBps: market.takerFeeBps,
    });
    const creatorFeeUsd = Number(((amountUsd * market.creatorFeeBps) / 10_000).toFixed(4));
    return {
      expectedPrice: Number(quote.effectivePrice.toFixed(4)),
      sharesOut: Number(quote.sharesOut.toFixed(3)),
      priceImpactBps: quote.priceImpactBps,
      feeUsd: Number(quote.feeUsd.toFixed(4)),
      creatorFeeUsd,
      worstCasePrice: Math.min(0.99, Number((quote.effectivePrice * 1.01).toFixed(4))),
    };
  },
};

export const worldAdapter: VenueAdapter = {
  capabilities: VENUE_CAPABILITIES["world"],
  getOrderBook: emptyOrderBook,
  quoteOrder(market, outcome, amountUsd) {
    const basePrice = outcome === "yes" ? market.yesPrice : market.noPrice;
    const impact = Math.min(0.03, (amountUsd / Math.max(market.liquidity, 10_000)) * 0.15);
    const execPrice = Math.min(0.99, Math.max(0.01, basePrice + impact));
    const feeUsd = Number(((amountUsd * market.takerFeeBps) / 10_000).toFixed(4));
    const netUsd = Math.max(amountUsd - feeUsd, 0.01);
    const sharesOut = netUsd / execPrice;
    return {
      expectedPrice: Number(execPrice.toFixed(4)),
      sharesOut: Number(sharesOut.toFixed(3)),
      priceImpactBps: Math.round(impact * 10_000),
      feeUsd,
      creatorFeeUsd: 0,
      worstCasePrice: Math.min(0.99, Number((execPrice * 1.01).toFixed(4))),
    };
  },
};

export function getVenueAdapter(venue: VenueId): VenueAdapter {
  if (venue === "world") return worldAdapter;
  return pmAmmAdapter;
}
