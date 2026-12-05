/**
 * 정산 계산
 * - 수수료: 주문 시점 수수료율 × 금액 (원 미만 반올림)
 * - 개인 코치(사업소득): 소득세 3% + 지방소득세(소득세의 10%), 각각 10원 미만 절사
 *   소득세가 1,000원 미만이면 소액부징수로 0원 (세무사 확인 필요)
 */
export function feeOf(gross: number, rate: number) {
  return Math.round(gross * rate);
}

export function withholdingOf(payable: number, taxType: string) {
  if (taxType === "BUSINESS") return { incomeTax: 0, localTax: 0, total: 0 };
  const incomeTax = Math.floor((payable * 0.03) / 10) * 10;
  if (incomeTax < 1000) return { incomeTax: 0, localTax: 0, total: 0 };
  const localTax = Math.floor((incomeTax * 0.1) / 10) * 10;
  return { incomeTax, localTax, total: incomeTax + localTax };
}

export interface SettleLine {
  gross: number;
  feeRate: number;
}

export function summarize(lines: SettleLine[], taxType: string) {
  const gross = lines.reduce((s, l) => s + l.gross, 0);
  const fee = lines.reduce((s, l) => s + feeOf(l.gross, l.feeRate), 0);
  const payable = gross - fee;
  const wh = withholdingOf(payable, taxType);
  return { gross, fee, withholding: wh.total, net: payable - wh.total };
}
