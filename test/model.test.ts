// @vitest-environment node
import { describe, expect, it } from "vitest";
import { cdf, M, START, WORLD } from "../src/model";

describe("store model", () => {
  it("starts at 27.9% gross margin and 2.047391895% profit margin", () => {
    const store = M.week(START, WORLD, 1);
    expect(store.gross * 100).toBeCloseTo(27.9, 1);
    expect(store.margin * 100).toBeCloseTo(2.047391895, 9);
  });

  it("centers the normal distribution at zero", () => {
    expect(cdf(0)).toBeCloseTo(0.5, 7);
  });

  it.each([0.25, 1, 2, 4])("has symmetric normal tails at ±%s", (z) => {
    expect(cdf(-z)).toBeCloseTo(1 - cdf(z), 14);
  });

  it("accounts for the full change in settled profit across decisions and shocks", () => {
    const d = { ...START, price: -4, brand: 35, hours: 4350, online: 12, doors: 1 };
    const w = { rival: 1, inflation: 1 };
    const change = M.settled(d, w).profit - M.settled(START, WORLD).profit;
    const total = Object.values(M.reasons(d, w)).reduce((sum, amount) => sum + amount, 0);
    expect(total).toBeCloseTo(change, 8);
  });
});
