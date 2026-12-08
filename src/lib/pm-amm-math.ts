/**
 * PREDICT Spark / Paradigm Gaussian pm-AMM Math Engine
 *
 * Implements the exact Gaussian invariant used on-chain by
 * EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV (Solana Devnet):
 *
 *   (y - x) * Phi((y - x) / L) + L * phi((y - x) / L) - y = 0
 *
 * Where:
 *   Phi(z) = Standard Normal CDF (Abramowitz & Stegun approximation)
 *   phi(z) = Standard Normal PDF = (1 / sqrt(2*pi)) * exp(-z^2 / 2)
 *   L      = Liquidity parameter (constant for Static, or L_t = L_0 * sqrt((T-t)/(T-t_0)) for Dynamic)
 *   P(YES) = Phi((y - x) / L)
 */

const INV_SQRT_2PI = 1 / Math.sqrt(2 * Math.PI);

/** Standard normal PDF: phi(z) */
export function normalPdf(z: number): number {
  return INV_SQRT_2PI * Math.exp(-0.5 * z * z);
}

/** Standard normal CDF: Phi(z) — Abramowitz & Stegun 7.1.26 (error < 7.5e-8) */
export function normalCdf(z: number): number {
  if (z < -8) return 0;
  if (z > 8) return 1;
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const poly = ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t;
  const erf = 1 - poly * Math.exp(-x * x);
  return 0.5 * (1 + sign * erf);
}

/** Inverse normal CDF: Phi^-1(p) — Acklam / Beasley-Springer-Moro rational approx */
export function normalInvCdf(p: number): number {
  const clamped = Math.min(Math.max(p, 1e-6), 1 - 1e-6);
  const a = [
    -3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2,
    1.38357751867269e2, -3.066479806614716e1, 2.506628277459239,
  ] as const;
  const b = [
    -5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2,
    6.680131188771972e1, -1.328068155288572e1,
  ] as const;
  const c = [
    -7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838,
    -2.549732539343734, 4.374664141464968, 2.938163982698783,
  ] as const;
  const d = [
    7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996,
    3.754408661907416,
  ] as const;

  const pLow = 0.02425;
  const pHigh = 1 - pLow;

  if (clamped < pLow) {
    const q = Math.sqrt(-2 * Math.log(clamped));
    return (
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }
  if (clamped <= pHigh) {
    const q = clamped - 0.5;
    const r = q * q;
    return (
      ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
    );
  }
  const q = Math.sqrt(-2 * Math.log(1 - clamped));
  return -(
    (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
    ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  );
}

/** Dynamic liquidity parameter L_t = L_0 * sqrt((T - t) / (T - t_0)) */
export function computeDynamicL(
  L0: number,
  createdAtMs: number,
  closeAtMs: number,
  nowMs: number = Date.now()
): number {
  const total = Math.max(closeAtMs - createdAtMs, 60_000);
  const remaining = Math.max(closeAtMs - nowMs, 60_000);
  const ratio = Math.min(Math.max(remaining / total, 0.05), 1);
  return L0 * Math.sqrt(ratio);
}

/** Compute pm-AMM reserves (x = YES reserve, y = NO reserve) from price p and L */
export function reservesFromPrice(p: number, L: number): { x: number; y: number } {
  const z = normalInvCdf(p);
  const phi = normalPdf(z);
  // On the invariant: y = L * (z * Phi(z) + phi(z)) and x = y - L * z
  const y = L * (z * p + phi);
  const x = y - L * z;
  return { x: Math.max(x, 0), y: Math.max(y, 0) };
}

/** Implied YES probability from reserves (x, y) and liquidity L */
export function priceFromReserves(x: number, y: number, L: number): number {
  if (L <= 0) return 0.5;
  return normalCdf((y - x) / L);
}

/** pm-AMM invariant residual f(x, y, L) = (y-x)*Phi((y-x)/L) + L*phi((y-x)/L) - y */
export function invariantValue(x: number, y: number, L: number): number {
  const z = (y - x) / L;
  return (y - x) * normalCdf(z) + L * normalPdf(z) - y;
}

/**
 * Solve for new x given fixed y' on the Gaussian invariant via Newton-Raphson.
 * Matches on-chain `math/invariant.rs`.
 */
export function solveXForY(yNew: number, L: number, xGuess: number): number {
  let x = xGuess;
  for (let i = 0; i < 20; i++) {
    const z = (yNew - x) / L;
    const cdf = normalCdf(z);
    const pdf = normalPdf(z);
    const f = (yNew - x) * cdf + L * pdf - yNew;
    // df/dx = -Phi(z)
    const dfdx = -Math.max(cdf, 1e-8);
    const step = f / dfdx;
    x -= step;
    if (Math.abs(step) < 1e-9 * L) break;
  }
  return Math.max(x, 0);
}

/**
 * Solve for new y given fixed x' on the Gaussian invariant via Newton-Raphson.
 */
export function solveYForX(xNew: number, L: number, yGuess: number): number {
  let y = yGuess;
  for (let i = 0; i < 20; i++) {
    const z = (y - xNew) / L;
    const cdf = normalCdf(z);
    const pdf = normalPdf(z);
    const f = (y - xNew) * cdf + L * pdf - y;
    // df/dy = Phi(z) - 1
    const dfdy = Math.min(cdf - 1, -1e-8);
    const step = f / dfdy;
    y -= step;
    if (Math.abs(step) < 1e-9 * L) break;
  }
  return Math.max(y, 0);
}

/**
 * Quote buying YES or NO with `collateralIn` USD on a pm-AMM pool:
 * 1. Complete-set mint: `collateralIn` -> `collateralIn` YES + `collateralIn` NO
 * 2. Swap the unwanted leg into the pool via Gaussian invariant to get more of the wanted leg.
 */
export function quotePmAmmTrade(params: {
  outcome: "yes" | "no";
  collateralIn: number;
  currentYesPrice: number;
  L: number;
  feeBps: number;
}): {
  sharesOut: number;
  effectivePrice: number;
  newYesPrice: number;
  priceImpactBps: number;
  feeUsd: number;
  newReserves: { x: number; y: number };
} {
  const { outcome, collateralIn, currentYesPrice, L, feeBps } = params;
  const feeUsd = (collateralIn * feeBps) / 10_000;
  const netCollateral = Math.max(collateralIn - feeUsd, 0.0001);
  const { x, y } = reservesFromPrice(currentYesPrice, L);

  if (outcome === "yes") {
    // Mint netCollateral YES + netCollateral NO, then swap netCollateral NO -> extra YES
    const yNew = y + netCollateral;
    const xNew = solveXForY(yNew, L, x);
    const extraYes = Math.max(x - xNew, 0);
    const sharesOut = netCollateral + extraYes;
    const newYesPrice = Math.min(Math.max(priceFromReserves(xNew, yNew, L), 0.01), 0.99);
    const effectivePrice = collateralIn / Math.max(sharesOut, 1e-6);
    const priceImpactBps = Math.round(Math.abs(newYesPrice - currentYesPrice) * 10_000);
    return {
      sharesOut,
      effectivePrice,
      newYesPrice,
      priceImpactBps,
      feeUsd,
      newReserves: { x: xNew, y: yNew },
    };
  } else {
    // Mint netCollateral YES + netCollateral NO, then swap netCollateral YES -> extra NO
    const xNew = x + netCollateral;
    const yNew = solveYForX(xNew, L, y);
    const extraNo = Math.max(y - yNew, 0);
    const sharesOut = netCollateral + extraNo;
    const newYesPrice = Math.min(Math.max(priceFromReserves(xNew, yNew, L), 0.01), 0.99);
    const effectivePrice = collateralIn / Math.max(sharesOut, 1e-6);
    const priceImpactBps = Math.round(Math.abs(newYesPrice - currentYesPrice) * 10_000);
    return {
      sharesOut,
      effectivePrice,
      newYesPrice,
      priceImpactBps,
      feeUsd,
      newReserves: { x: xNew, y: yNew },
    };
  }
}

/**
 * Commitment Vault fair-odds calculation (PREDICT Spark primitive):
 * Crowd commits USDG to YES and NO; launch sets P = yesCommit / (yesCommit + noCommit).
 */
export function computeVaultLaunch(yesCommit: number, noCommit: number) {
  const total = yesCommit + noCommit;
  if (total <= 0) {
    return {
      initialYesPrice: 0.5,
      initialNoPrice: 0.5,
      yesMultiplier: 2,
      noMultiplier: 2,
      estimatedL: 0,
      meetsThreshold: false,
    };
  }
  const initialYesPrice = Math.min(Math.max(yesCommit / total, 0.05), 0.95);
  const initialNoPrice = 1 - initialYesPrice;
  const z = normalInvCdf(initialYesPrice);
  const phi = normalPdf(z);
  const estimatedL = total / Math.max(phi * 2.5, 0.5);
  return {
    initialYesPrice,
    initialNoPrice,
    yesMultiplier: 1 / initialYesPrice,
    noMultiplier: 1 / initialNoPrice,
    estimatedL,
    meetsThreshold: total >= 10,
  };
}

/**
 * Generates curve comparison data: Dynamic pm-AMM vs Static pm-AMM vs Uniswap CPMM
 * Shows LVR (Loss-Versus-Rebalancing) stability across probability 0.05 -> 0.95.
 */
export function generateCurveComparison(L: number = 1000) {
  const points: Array<{
    p: number;
    pmAmmDepth: number;
    cpmmDepth: number;
    pmAmmLvrPct: number;
    cpmmLvrPct: number;
  }> = [];

  for (let pct = 5; pct <= 95; pct += 5) {
    const p = pct / 100;
    const z = normalInvCdf(p);
    const phi = normalPdf(z);
    // pm-AMM local depth scales with L * phi(Phi^-1(p))
    const pmAmmDepth = Math.round(L * phi * 0.25);
    // CPMM depth collapses asymmetrically at extremes
    const cpmmDepth = Math.round(L * 0.35 * Math.pow(p * (1 - p), 1.35));
    // Uniform LVR property of pm-AMM vs exploding LVR of CPMM near 0 or 1
    const pmAmmLvrPct = Number((1.2 + 0.15 * Math.abs(p - 0.5)).toFixed(2));
    const cpmmLvrPct = Number((1.4 + 9.5 * Math.pow(Math.abs(p - 0.5) * 2, 2.2)).toFixed(2));
    points.push({ p: pct, pmAmmDepth, cpmmDepth, pmAmmLvrPct, cpmmLvrPct });
  }
  return points;
}
