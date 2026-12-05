/**
 * 취소·환불 규정 (docs/02-취소-환불-규정.md 구현)
 * - 결제 후 7일 이내 + 미사용: 전액 환불 (전자상거래법 청약철회)
 * - 그 외: 결제액 − 사용회차×회당 실결제단가 − 결제액의 10% (소비자분쟁해결기준 체육시설업)
 * - 레슨 24시간 전까지 무료 취소, 이후 취소·노쇼는 1회 차감
 */
import { DAY, HOUR } from "../time";

export const WITHDRAWAL_DAYS = 7;
export const PENALTY_RATE = 0.1;
export const FREE_CANCEL_HOURS = 24;

export type RefundRule = "WITHDRAWAL_7D" | "UNUSED_10PCT" | "PARTIAL_10PCT" | "COACH_FAULT_FULL";

export interface RefundInput {
  amount: number; // 수강권 결제액
  unitPrice: number; // 회당 실결제 단가
  usedCount: number; // 사용(차감)된 회차 수
  paidAt: Date;
  now: Date;
  coachFault?: boolean; // 코치 귀책(활동중단·부적절 행위 등) → 위약금 없음
}

export interface RefundResult {
  refund: number; // 수강생에게 돌려줄 금액
  penalty: number; // 공제한 위약금 (코치 정산 대상)
  usedAmount: number; // 사용분 금액
  rule: RefundRule;
}

export function computePassRefund(i: RefundInput): RefundResult {
  const usedAmount = Math.min(i.amount, i.usedCount * i.unitPrice);
  const remainingValue = i.amount - usedAmount;

  if (i.coachFault) {
    return { refund: remainingValue, penalty: 0, usedAmount, rule: "COACH_FAULT_FULL" };
  }
  const withinWithdrawal = i.now.getTime() - i.paidAt.getTime() <= WITHDRAWAL_DAYS * DAY;
  if (i.usedCount === 0 && withinWithdrawal) {
    return { refund: i.amount, penalty: 0, usedAmount: 0, rule: "WITHDRAWAL_7D" };
  }
  const maxPenalty = Math.floor(i.amount * PENALTY_RATE);
  const penalty = Math.min(maxPenalty, remainingValue);
  return {
    refund: remainingValue - penalty,
    penalty,
    usedAmount,
    rule: i.usedCount === 0 ? "UNUSED_10PCT" : "PARTIAL_10PCT",
  };
}

export const RULE_LABEL: Record<RefundRule, string> = {
  WITHDRAWAL_7D: "결제 후 7일 이내 미사용 — 전액 환불",
  UNUSED_10PCT: "미사용(7일 경과) — 결제액 10% 공제",
  PARTIAL_10PCT: "일부 사용 — 사용분 + 결제액 10% 공제",
  COACH_FAULT_FULL: "코치 귀책 — 잔여분 전액 환불",
};

export type MemberCancelResult = "FREE" | "LATE" | "NOT_ALLOWED";

/** 수강생이 예약을 취소할 때: 24시간 전까지 무료, 이후는 1회 차감, 시작 후는 불가 */
export function memberCancelType(startAt: Date, now: Date): MemberCancelResult {
  const diff = startAt.getTime() - now.getTime();
  if (diff <= 0) return "NOT_ALLOWED";
  return diff >= FREE_CANCEL_HOURS * HOUR ? "FREE" : "LATE";
}

/** 회당 실결제 단가 (할인 적용가 기준, 원 미만 절사) */
export const unitPriceOf = (amount: number, sessions: number) => Math.floor(amount / sessions);
