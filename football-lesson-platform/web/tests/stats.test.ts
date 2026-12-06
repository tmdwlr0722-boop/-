import { describe, expect, it } from "vitest";
import { normCdf, sampleSizePerArm, twoProportionZTest } from "../src/lib/policy/stats";

describe("A/B 통계", () => {
  it("정규분포 CDF", () => {
    expect(normCdf(0)).toBeCloseTo(0.5, 6);
    expect(normCdf(1.959964)).toBeCloseTo(0.975, 4);
    expect(normCdf(-1.644854)).toBeCloseTo(0.05, 4);
  });
  it("두 비율 z-검정: 200/1000 vs 250/1000 → p≈0.0074", () => {
    const r = twoProportionZTest(200, 1000, 250, 1000)!;
    expect(r.lift).toBeCloseTo(0.25, 6);
    expect(r.z).toBeCloseTo(2.6774, 3);
    expect(r.pValue).toBeCloseTo(0.00742, 4);
  });
  it("차이 없음/표본 없음", () => {
    expect(twoProportionZTest(10, 100, 10, 100)!.pValue).toBeCloseTo(1, 6);
    expect(twoProportionZTest(0, 0, 1, 10)).toBeNull();
    expect(twoProportionZTest(0, 10, 0, 10)!.pValue).toBe(1);
  });
  it("필요 표본수: 기준 2%, +30% → 군당 약 9,800명", () => {
    const n = sampleSizePerArm(0.02, 0.3);
    expect(n).toBeGreaterThan(9500);
    expect(n).toBeLessThan(10000);
  });
});
