import { describe, expect, it } from "vitest";
import { computePassRefund, memberCancelType, unitPriceOf } from "@/lib/policy/refund";
import { feeOf, summarize, withholdingOf } from "@/lib/policy/settlement";
import { generateSlots } from "@/lib/policy/slots";
import { kstParts, kstToUtc } from "@/lib/time";

const D = (s: string) => new Date(s);

describe("환불 규정", () => {
  const base = { amount: 180000, unitPrice: 45000, paidAt: D("2026-12-01T00:00:00Z") };

  it("결제 후 7일 이내 + 미사용 → 전액 환불", () => {
    const r = computePassRefund({ ...base, usedCount: 0, now: D("2026-12-07T00:00:00Z") });
    expect(r).toMatchObject({ refund: 180000, penalty: 0, rule: "WITHDRAWAL_7D" });
  });

  it("7일 경과 + 미사용 → 10% 공제", () => {
    const r = computePassRefund({ ...base, usedCount: 0, now: D("2026-12-09T00:00:00Z") });
    expect(r).toMatchObject({ refund: 162000, penalty: 18000, rule: "UNUSED_10PCT" });
  });

  it("7일 이내라도 1회 사용 시 사용분 + 10% 공제", () => {
    const r = computePassRefund({ ...base, usedCount: 1, now: D("2026-12-03T00:00:00Z") });
    expect(r).toMatchObject({ refund: 180000 - 45000 - 18000, penalty: 18000, rule: "PARTIAL_10PCT" });
  });

  it("문서 예시: 4회권 180,000원 2회 사용 → 72,000원", () => {
    const r = computePassRefund({ ...base, usedCount: 2, now: D("2026-12-20T00:00:00Z") });
    expect(r.refund).toBe(72000);
  });

  it("잔여 가치가 10%보다 적으면 위약금은 잔여 가치까지만, 환불은 0원", () => {
    const r = computePassRefund({ ...base, usedCount: 4, now: D("2026-12-20T00:00:00Z") });
    expect(r).toMatchObject({ refund: 0, penalty: 0 });
    const r2 = computePassRefund({ amount: 100000, unitPrice: 25000, usedCount: 3, paidAt: base.paidAt, now: D("2026-12-20T00:00:00Z") });
    expect(r2).toMatchObject({ refund: 15000, penalty: 10000 });
  });

  it("코치 귀책 → 위약금 없이 잔여분 전액", () => {
    const r = computePassRefund({ ...base, usedCount: 1, coachFault: true, now: D("2026-12-20T00:00:00Z") });
    expect(r).toMatchObject({ refund: 135000, penalty: 0, rule: "COACH_FAULT_FULL" });
  });

  it("회당 단가는 할인가 기준, 원 미만 절사", () => {
    expect(unitPriceOf(100000, 3)).toBe(33333);
  });
});

describe("예약 취소 시점", () => {
  const start = D("2026-12-10T09:00:00Z");
  it("24시간 이상 전 → 무료", () => expect(memberCancelType(start, D("2026-12-09T09:00:00Z"))).toBe("FREE"));
  it("24시간 이내 → 1회 차감", () => expect(memberCancelType(start, D("2026-12-09T09:00:01Z"))).toBe("LATE"));
  it("시작 이후 → 불가", () => expect(memberCancelType(start, start)).toBe("NOT_ALLOWED"));
});

describe("정산", () => {
  it("수수료 10%", () => expect(feeOf(50000, 0.1)).toBe(5000));
  it("원천징수: 45,000원 → 소득세 1,350 + 지방세 130(10원 미만 절사) = 1,480", () => {
    expect(withholdingOf(45000, "INDIVIDUAL")).toEqual({ incomeTax: 1350, localTax: 130, total: 1480 });
  });
  it("사업자 코치는 원천징수 없음", () => expect(withholdingOf(45000, "BUSINESS").total).toBe(0));
  it("소득세 1,000원 미만은 소액부징수", () => expect(withholdingOf(30000, "INDIVIDUAL").total).toBe(0));
  it("여러 건 합산", () => {
    const s = summarize([{ gross: 50000, feeRate: 0.1 }, { gross: 45000, feeRate: 0.1 }], "INDIVIDUAL");
    expect(s).toEqual({ gross: 95000, fee: 9500, withholding: 2560 + 250, net: 85500 - 2810 });
  });
});

describe("슬롯 생성 (KST)", () => {
  it("KST 18:00 은 UTC 09:00", () => {
    expect(kstToUtc(2026, 12, 8, "18:00").toISOString()).toBe("2026-12-08T09:00:00.000Z");
  });
  it("화요일 18~21시, 60분 → 3개 슬롯", () => {
    const now = D("2026-12-06T00:00:00Z"); // KST 12/6(일) 09:00
    const slots = generateSlots([{ weekday: 2, startTime: "18:00", endTime: "21:00", slotMin: 60, capacity: 1, location: "A" }], now, 7);
    expect(slots.map((s) => s.startAt.toISOString())).toEqual([
      "2026-12-08T09:00:00.000Z",
      "2026-12-08T10:00:00.000Z",
      "2026-12-08T11:00:00.000Z",
    ]);
    expect(kstParts(slots[0].startAt).weekday).toBe(2);
  });
  it("이미 지난 시각은 만들지 않음", () => {
    const now = D("2026-12-08T09:30:00Z"); // KST 화 18:30
    const slots = generateSlots([{ weekday: 2, startTime: "18:00", endTime: "21:00", slotMin: 60, capacity: 1, location: "A" }], now, 1);
    expect(slots).toHaveLength(2);
  });
});
