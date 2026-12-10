import { describe, expect, it } from "vitest";
import { Keypair, SystemProgram } from "@solana/web3.js";
import { buildTipInstructions, tipBaseUnits, tipMemo } from "./solana-tip";

describe("solana tips", () => {
  const from = Keypair.generate().publicKey;
  const to = Keypair.generate().publicKey;

  it("converts amounts to base units", () => {
    expect(tipBaseUnits(5, "USDC")).toBe(BigInt(5_000_000));
    expect(tipBaseUnits(0.03, "SOL")).toBe(BigInt(30_000_000));
  });

  it("rejects bad amounts", () => {
    expect(() => tipBaseUnits(0, "USDC")).toThrow();
    expect(() => tipBaseUnits(Number.NaN, "SOL")).toThrow();
  });

  it("builds a SOL transfer plus memo", () => {
    const ixs = buildTipInstructions({ from, to, amount: 0.03, token: "SOL", toHandle: "@alice" });
    expect(ixs).toHaveLength(2);
    expect(ixs[0]?.programId.equals(SystemProgram.programId)).toBe(true);
    expect(ixs[1]?.data.toString()).toBe(tipMemo("alice", 0.03, "SOL"));
  });

  it("builds ATA create + checked transfer + memo for USDC", () => {
    const ixs = buildTipInstructions({ from, to, amount: 5, token: "USDC", toHandle: "alice" });
    expect(ixs).toHaveLength(3);
  });
});
