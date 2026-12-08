import { describe, expect, it } from "vitest";
import {
  computeDynamicL,
  computeVaultLaunch,
  invariantValue,
  normalCdf,
  normalInvCdf,
  priceFromReserves,
  quotePmAmmTrade,
  reservesFromPrice,
} from "@/lib/pm-amm-math";

describe("normal distribution helpers", () => {
  it("normalCdf matches known values", () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 6);
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 3);
    expect(normalCdf(-1.96)).toBeCloseTo(0.025, 3);
  });

  it("normalInvCdf undoes normalCdf", () => {
    for (const p of [0.01, 0.1, 0.37, 0.5, 0.63, 0.9, 0.99]) {
      expect(normalCdf(normalInvCdf(p))).toBeCloseTo(p, 5);
    }
  });
});

describe("reserves and price", () => {
  it("reserves built from a price sit on the invariant and give that price back", () => {
    const L = 1000;
    for (const p of [0.05, 0.3, 0.5, 0.72, 0.95]) {
      const { x, y } = reservesFromPrice(p, L);
      expect(priceFromReserves(x, y, L)).toBeCloseTo(p, 4);
      expect(Math.abs(invariantValue(x, y, L))).toBeLessThan(1e-3 * L);
    }
  });

  it("a pool with no liquidity reads as 50/50", () => {
    expect(priceFromReserves(10, 20, 0)).toBe(0.5);
  });
});

describe("quotePmAmmTrade", () => {
  const base = { collateralIn: 100, currentYesPrice: 0.4, L: 1000, feeBps: 50 };

  it("buying YES returns more shares than collateral and raises the YES price", () => {
    const q = quotePmAmmTrade({ ...base, outcome: "yes" });
    expect(q.sharesOut).toBeGreaterThan(base.collateralIn - q.feeUsd);
    expect(q.newYesPrice).toBeGreaterThan(base.currentYesPrice);
    expect(q.effectivePrice).toBeGreaterThan(0);
    expect(q.effectivePrice).toBeLessThan(1);
  });

  it("buying NO lowers the YES price", () => {
    const q = quotePmAmmTrade({ ...base, outcome: "no" });
    expect(q.newYesPrice).toBeLessThan(base.currentYesPrice);
  });

  it("charges the fee in basis points of the collateral", () => {
    expect(quotePmAmmTrade({ ...base, outcome: "yes" }).feeUsd).toBeCloseTo(0.5, 10);
  });

  it("a bigger order moves the price more", () => {
    const small = quotePmAmmTrade({ ...base, outcome: "yes", collateralIn: 10 });
    const large = quotePmAmmTrade({ ...base, outcome: "yes", collateralIn: 500 });
    expect(large.priceImpactBps).toBeGreaterThan(small.priceImpactBps);
    expect(large.effectivePrice).toBeGreaterThan(small.effectivePrice);
  });

  it("deeper liquidity moves the price less", () => {
    const shallow = quotePmAmmTrade({ ...base, outcome: "yes", L: 200 });
    const deep = quotePmAmmTrade({ ...base, outcome: "yes", L: 5000 });
    expect(deep.priceImpactBps).toBeLessThan(shallow.priceImpactBps);
  });

  it("keeps the new price between 1¢ and 99¢", () => {
    const q = quotePmAmmTrade({ ...base, outcome: "yes", collateralIn: 1_000_000, currentYesPrice: 0.9 });
    expect(q.newYesPrice).toBeLessThanOrEqual(0.99);
    expect(q.newYesPrice).toBeGreaterThanOrEqual(0.01);
  });
});

describe("computeDynamicL", () => {
  const created = 0;
  const close = 10 * 3_600_000;

  it("is the full L at creation and shrinks as the close nears", () => {
    expect(computeDynamicL(1000, created, close, created)).toBeCloseTo(1000, 6);
    expect(computeDynamicL(1000, created, close, close / 2)).toBeLessThan(1000);
  });

  it("never drops below sqrt(5%) of L, even after the close", () => {
    expect(computeDynamicL(1000, created, close, close * 2)).toBeCloseTo(1000 * Math.sqrt(0.05), 6);
  });
});

describe("computeVaultLaunch", () => {
  it("prices YES by its share of the commitments", () => {
    const launch = computeVaultLaunch(300, 700);
    expect(launch.initialYesPrice).toBeCloseTo(0.3, 10);
    expect(launch.initialNoPrice).toBeCloseTo(0.7, 10);
    expect(launch.meetsThreshold).toBe(true);
  });

  it("caps a one-sided vault at 5¢ / 95¢", () => {
    expect(computeVaultLaunch(1000, 0).initialYesPrice).toBe(0.95);
    expect(computeVaultLaunch(0, 1000).initialYesPrice).toBe(0.05);
  });

  it("an empty vault opens at 50/50 and is not ready to launch", () => {
    const launch = computeVaultLaunch(0, 0);
    expect(launch.initialYesPrice).toBe(0.5);
    expect(launch.meetsThreshold).toBe(false);
  });
});
