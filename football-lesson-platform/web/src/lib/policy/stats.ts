/** A/B 테스트용 통계 (순수 함수) */

/** 표준정규분포 누적분포함수 (Abramowitz–Stegun 7.1.26 근사, 오차 < 1.5e-7) */
export function normCdf(z: number) {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

/** 두 비율 z-검정 (양측). 표본이 없으면 null */
export function twoProportionZTest(xA: number, nA: number, xB: number, nB: number) {
  if (nA === 0 || nB === 0) return null;
  const pA = xA / nA;
  const pB = xB / nB;
  const p = (xA + xB) / (nA + nB);
  const se = Math.sqrt(p * (1 - p) * (1 / nA + 1 / nB));
  if (se === 0) return { pA, pB, lift: pA === 0 ? null : (pB - pA) / pA, z: 0, pValue: 1 };
  const z = (pB - pA) / se;
  return { pA, pB, lift: pA === 0 ? null : (pB - pA) / pA, z, pValue: 2 * (1 - normCdf(Math.abs(z))) };
}

/** 군당 필요 표본수 (양측 α, 검정력 1-β) — 기준 전환율 p1, 상대 개선 lift */
export function sampleSizePerArm(p1: number, lift: number, alpha = 0.05, power = 0.8) {
  const p2 = p1 * (1 + lift);
  const zA = alpha === 0.05 ? 1.959964 : 2.575829;
  const zB = power === 0.8 ? 0.841621 : 1.281552;
  const pBar = (p1 + p2) / 2;
  const n = (zA * Math.sqrt(2 * pBar * (1 - pBar)) + zB * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2))) ** 2 / (p2 - p1) ** 2;
  return Math.ceil(n);
}
