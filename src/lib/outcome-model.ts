import { type Market } from "./types";

/**
 * SPARTA Market Consensus & Midpoint Signal
 *
 * Computes transparent implied probabilities directly from the live market
 * midpoint and, when available, an external live consensus probability
 * (e.g. live bookmaker consensus). Zero hardcoded priors or invented biases.
 */

export interface OutcomeSignal {
  modelYesProb: number; // 0.01 - 0.99
  marketYesProb: number;
  edgePct: number; // positive = YES spread, negative = NO spread, 0 = aligned
  recommendedSide: "yes" | "no";
  confidence: "High" | "Medium" | "Balanced";
  historicalSample: number;
  summary: string;
}

export function computeOutcomeSignal(
  market: Market,
  externalConsensusYes?: number
): OutcomeSignal {
  const marketYesProb = market.yesPrice;
  const hasExternalConsensus =
    typeof externalConsensusYes === "number" &&
    Number.isFinite(externalConsensusYes) &&
    externalConsensusYes > 0 &&
    externalConsensusYes < 1;

  const modelYesProb = hasExternalConsensus
    ? Number(externalConsensusYes.toFixed(2))
    : marketYesProb;
  const edgePct = hasExternalConsensus
    ? Math.round((externalConsensusYes - marketYesProb) * 100)
    : 0;
  const absEdge = Math.abs(edgePct);

  return {
    modelYesProb,
    marketYesProb,
    edgePct,
    recommendedSide: hasExternalConsensus
      ? edgePct >= 0
        ? "yes"
        : "no"
      : marketYesProb >= 0.5
        ? "yes"
        : "no",
    confidence:
      absEdge >= 7 ? "High" : absEdge >= 3 ? "Medium" : "Balanced",
    historicalSample: 0,
    summary: hasExternalConsensus
      ? "Live consensus spread between external bookmaker odds and market midpoint."
      : "Derived from live market midpoint.",
  };
}

export const YEAR_ROUND_SEASONS = [
  { sport: "Football", months: "Aug – May", active: [1, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 1], color: "#2563EB" },
  { sport: "NBA", months: "Oct – Jun", active: [1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 1, 1], color: "#EA580C" },
  { sport: "ATP / WTA Tennis", months: "Jan – Nov", active: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0], color: "#00B86B" },
  { sport: "Formula 1", months: "Mar – Dec", active: [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], color: "#F04438" },
  { sport: "UFC / Combat", months: "Jan – Dec", active: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], color: "#9333EA" },
];
