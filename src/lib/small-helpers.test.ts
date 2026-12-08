import { describe, expect, it } from "vitest";
import { itemAt } from "@/lib/arrays";
import { asMarketSport } from "@/lib/sport-keys";

describe("itemAt", () => {
  it("returns the item at an index in range", () => {
    expect(itemAt(["a", "b"], 1)).toBe("b");
  });

  it("returns undefined past the end and for negative indexes, unlike Array.at", () => {
    expect(itemAt(["a", "b"], 2)).toBeUndefined();
    expect(itemAt(["a", "b"], -1)).toBeUndefined();
  });
});

describe("asMarketSport", () => {
  it("accepts a sport markets can belong to", () => {
    expect(asMarketSport("tennis")).toBe("tennis");
  });

  it("rejects the 'all' filter, unknown names and non-strings", () => {
    expect(asMarketSport("all")).toBeUndefined();
    expect(asMarketSport("cricket")).toBeUndefined();
    expect(asMarketSport(3)).toBeUndefined();
  });
});
