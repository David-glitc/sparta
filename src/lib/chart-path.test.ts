import { describe, expect, it } from "vitest";
import { areaUnder, smoothPath } from "@/lib/chart-path";

describe("smoothPath", () => {
  it("draws nothing for fewer than two points", () => {
    expect(smoothPath([])).toBe("");
    expect(smoothPath([{ x: 1, y: 1 }])).toBe("");
  });

  it("starts at the first point and has one curve segment per gap", () => {
    const d = smoothPath([{ x: 0, y: 10 }, { x: 5, y: 0 }, { x: 10, y: 10 }]);
    expect(d.startsWith("M 0.0 10.0")).toBe(true);
    expect(d.match(/ C /g)).toHaveLength(2);
    expect(d.endsWith("10.0 10.0")).toBe(true);
  });

  it("is a straight line through two points", () => {
    expect(smoothPath([{ x: 0, y: 0 }, { x: 6, y: 6 }])).toBe("M 0.0 0.0 C 1.0 1.0, 5.0 5.0, 6.0 6.0");
  });
});

describe("areaUnder", () => {
  it("closes the line down to the baseline", () => {
    expect(areaUnder([{ x: 0, y: 0 }, { x: 6, y: 6 }], 20)).toBe("M 0.0 0.0 C 1.0 1.0, 5.0 5.0, 6.0 6.0 L 6.0 20 L 0.0 20 Z");
  });

  it("is empty when there is no line", () => {
    expect(areaUnder([{ x: 0, y: 0 }], 20)).toBe("");
  });
});
