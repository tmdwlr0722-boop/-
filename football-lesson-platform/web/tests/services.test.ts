import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  bookWithPass,
  BookingError,
  cancelByMember,
  confirmOrderPaid,
  disputeBooking,
  executePassRefund,
  markByCoach,
  releaseExpiredHolds,
  startCheckout,
} from "@/lib/services/booking";
import { syncCoachSlots } from "@/lib/services/slots";
import { buildSettlements } from "@/lib/services/settlement";
import { DAY, HOUR } from "@/lib/time";

// 기준 시각: 2026-12-07(월) 00:00 UTC = KST 09:00
const T0 = new Date("2026-12-07T00:00:00Z");
const at = (h: number) => new Date(T0.getTime() + h * HOUR);

let memberId: string, member2Id: string, adminId: string, coachUserId: string, coachId: string;
let studentId: string, student2Id: string, pkg4Id: string, groupId: string;

const mockPay = (amount: number, key: string) => ({ provider: "MOCK" as const, providerKey: key, amount });

async function slotsOf(capacity: number) {
  return db.timeSlot.findMany({ where: { coachId, capacity }, orderBy: { startAt: "asc" } });
}

beforeAll(async () => {
  const mk = (email: string, roles: string) => db.user.create({ data: { email, passwordHash: "x", name: email, phone: "010", roles } });
  memberId = (await mk("m@test", "member")).id;
  member2Id = (await mk("m2@test", "member")).id;
  adminId = (await mk("a@test", "member,admin")).id;
  coachUserId = (await mk("c@test", "member,coach")).id;
  const coach = await db.coachProfile.create({
    data: {
      userId: coachUserId, status: "APPROVED", headline: "h", intro: "i", topLevel: "PRO", position: "MF",
      regions: "흥덕구", ageGroups: "KIDS", taxType: "INDIVIDUAL",
    },
  });
  coachId = coach.id;
  studentId = (await db.student.create({ data: { guardianId: memberId, name: "아이", birthYear: 2015 } })).id;
  student2Id = (await db.student.create({ data: { guardianId: member2Id, name: "아이2", birthYear: 2014 } })).id;
  pkg4Id = (await db.product.create({
    data: { coachId, title: "1:1 4회권", kind: "PRIVATE", durationMin: 60, sessionsCount: 4, price: 180000, validDays: 60, location: "흥덕 구장" },
  })).id;
  groupId = (await db.product.create({
    data: { coachId, title: "소그룹 1회", kind: "GROUP", durationMin: 60, sessionsCount: 1, price: 30000, maxPeople: 3, validDays: 30, location: "흥덕 구장" },
  })).id;
  // 화(2)·수(3) 18~21시 1:1, 토(6) 10~12시 소그룹 3명
  await db.availabilityRule.createMany({
    data: [
      { coachId, weekday: 2, startTime: "18:00", endTime: "21:00", capacity: 1, location: "흥덕 구장" },
      { coachId, weekday: 3, startTime: "18:00", endTime: "21:00", capacity: 1, location: "흥덕 구장" },
      { coachId, weekday: 6, startTime: "10:00", endTime: "12:00", capacity: 3, location: "흥덕 구장" },
    ],
  });
  await syncCoachSlots(coachId, T0);
});

describe("예약·결제", () => {
  it("규칙대로 슬롯이 생성된다 (28일)", async () => {
    expect((await slotsOf(1)).length).toBe(4 * 2 * 3);
    expect((await slotsOf(3)).length).toBe(4 * 2);
  });

  it("같은 1:1 시간은 동시에 한 명만 잡을 수 있다 (중복 예약 방지)", async () => {
    const [slot] = await slotsOf(1);
    const results = await Promise.allSettled([
      startCheckout({ userId: memberId, productId: pkg4Id, slotId: slot.id, studentId, agreed: true, now: T0 }),
      startCheckout({ userId: member2Id, productId: pkg4Id, slotId: slot.id, studentId: student2Id, agreed: true, now: T0 }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await db.timeSlot.findUnique({ where: { id: slot.id } }))!.bookedCount).toBe(1);
  });

  it("환불 규정 미동의, 남의 수강자, 상품 종류와 맞지 않는 시간은 거절", async () => {
    const [, slot] = await slotsOf(1);
    const [gslot] = await slotsOf(3);
    await expect(startCheckout({ userId: memberId, productId: pkg4Id, slotId: slot.id, studentId, agreed: false, now: T0 })).rejects.toThrow(BookingError);
    await expect(startCheckout({ userId: memberId, productId: pkg4Id, slotId: slot.id, studentId: student2Id, agreed: true, now: T0 })).rejects.toThrow(BookingError);
    await expect(startCheckout({ userId: memberId, productId: pkg4Id, slotId: gslot.id, studentId, agreed: true, now: T0 })).rejects.toThrow(BookingError);
  });

  it("결제 대기 10분이 지나면 자리가 풀린다", async () => {
    const slots = await slotsOf(1);
    const slot = slots[2];
    await startCheckout({ userId: member2Id, productId: pkg4Id, slotId: slot.id, studentId: student2Id, agreed: true, now: T0 });
    expect((await db.timeSlot.findUnique({ where: { id: slot.id } }))!.bookedCount).toBe(1);
    await releaseExpiredHolds(new Date(T0.getTime() + 11 * 60000));
    expect((await db.timeSlot.findUnique({ where: { id: slot.id } }))!.bookedCount).toBe(0);
  });

  it("금액이 다르면 결제 확정 거절, 맞으면 수강권 발급 + 첫 회차 확정", async () => {
    const now = new Date(T0.getTime() + 20 * 60000);
    const [, slot] = await slotsOf(1);
    const order = await startCheckout({ userId: memberId, productId: pkg4Id, slotId: slot.id, studentId, agreed: true, now });
    await expect(confirmOrderPaid(order.id, mockPay(1000, "k1"), now)).rejects.toThrow("결제 금액");
    await confirmOrderPaid(order.id, mockPay(180000, "k1"), now);
    const pass = await db.pass.findUniqueOrThrow({ where: { orderId: order.id }, include: { bookings: true } });
    expect(pass).toMatchObject({ total: 4, remaining: 3, status: "ACTIVE" });
    expect(pass.bookings[0].status).toBe("CONFIRMED");
    // 중복 호출은 무시
    await confirmOrderPaid(order.id, mockPay(180000, "k1"), now);
    expect(await db.payment.count({ where: { orderId: order.id } })).toBe(1);
  });
});

describe("수강권 예약·취소·출석", () => {
  let passId: string;
  beforeAll(async () => {
    passId = (await db.pass.findFirstOrThrow({ where: { order: { userId: memberId } } })).id;
    // 이후 테스트와 겹치지 않도록 앞선 결제 대기 건 정리
    await releaseExpiredHolds(new Date(T0.getTime() + HOUR));
  });

  it("남은 회차로 추가 예약, 24시간 전 취소는 회차 복원", async () => {
    const slots = await slotsOf(1);
    const b = await bookWithPass({ userId: memberId, passId, slotId: slots[5].id, now: T0 });
    expect((await db.pass.findUniqueOrThrow({ where: { id: passId } })).remaining).toBe(2);
    const type = await cancelByMember({ userId: memberId, bookingId: b.id, now: T0 });
    expect(type).toBe("FREE");
    expect((await db.pass.findUniqueOrThrow({ where: { id: passId } })).remaining).toBe(3);
    expect((await db.timeSlot.findUniqueOrThrow({ where: { id: slots[5].id } })).bookedCount).toBe(0);
  });

  it("24시간 이내 취소는 1회 차감", async () => {
    const slots = await slotsOf(1);
    const slot = slots[6];
    const b = await bookWithPass({ userId: memberId, passId, slotId: slot.id, now: T0 });
    const type = await cancelByMember({ userId: memberId, bookingId: b.id, now: new Date(slot.startAt.getTime() - 2 * HOUR) });
    expect(type).toBe("LATE");
    expect((await db.booking.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("LATE_CANCELLED");
    expect((await db.pass.findUniqueOrThrow({ where: { id: passId } })).remaining).toBe(2);
  });

  it("다른 회원은 내 예약을 취소할 수 없다", async () => {
    const b = await db.booking.findFirstOrThrow({ where: { passId, status: "CONFIRMED" } });
    await expect(cancelByMember({ userId: member2Id, bookingId: b.id, now: T0 })).rejects.toThrow("본인");
  });

  it("코치는 레슨 시작 후 출석 체크, 수강생은 48시간 내 이의제기", async () => {
    const b = await db.booking.findFirstOrThrow({ where: { passId, status: "CONFIRMED" }, include: { slot: true } });
    await expect(markByCoach({ coachUserId: coachUserId, bookingId: b.id, result: "ATTENDED", now: T0 })).rejects.toThrow("시작 후");
    await markByCoach({ coachUserId: coachUserId, bookingId: b.id, result: "ATTENDED", feedback: "인사이드 패스 좋아짐", now: b.slot.endAt });
    expect((await db.booking.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("COMPLETED");
    await expect(
      disputeBooking({ userId: memberId, bookingId: b.id, reason: "x", now: new Date(b.slot.endAt.getTime() + 49 * HOUR) }),
    ).rejects.toThrow("48시간");
  });

  it("코치가 24시간 이내 취소하면 회차 복원 + 코치 패널티", async () => {
    const slots = await slotsOf(1);
    const slot = slots[8];
    const b = await bookWithPass({ userId: memberId, passId, slotId: slot.id, now: T0 });
    await markByCoach({ coachUserId, bookingId: b.id, result: "COACH_CANCEL", now: new Date(slot.startAt.getTime() - HOUR) });
    // 예약하며 2→1, 코치 취소로 다시 2
    expect((await db.pass.findUniqueOrThrow({ where: { id: passId } })).remaining).toBe(2);
    expect((await db.coachProfile.findUniqueOrThrow({ where: { id: coachId } })).penaltyCount).toBe(1);
  });
});

describe("환불·정산", () => {
  it("2회 사용 후 환불: 180,000 − 2×45,000 − 18,000 = 72,000원, 남은 예약 자동 취소", async () => {
    const pass = await db.pass.findFirstOrThrow({ where: { order: { userId: memberId } } });
    const slots = await slotsOf(1);
    const future = await bookWithPass({ userId: memberId, passId: pass.id, slotId: slots[10].id, now: T0 });
    const pv = await executePassRefund({ adminId, passId: pass.id, coachFault: false, reason: "단순 변심", now: at(24 * 20) });
    expect(pv).toMatchObject({ usedCount: 2, refund: 72000, penalty: 18000, rule: "PARTIAL_10PCT" });
    expect((await db.booking.findUniqueOrThrow({ where: { id: future.id } })).status).toBe("CANCELLED");
    expect((await db.pass.findUniqueOrThrow({ where: { id: pass.id } }))).toMatchObject({ status: "REFUNDED", remaining: 0 });
    await expect(executePassRefund({ adminId, passId: pass.id, coachFault: false, reason: "again", now: at(24 * 20) })).rejects.toThrow();
  });

  it("정산: 레슨 2회(45,000×2) + 위약금 18,000, 수수료 10%, 원천징수", async () => {
    const [st] = await buildSettlements(adminId, new Date(T0.getTime() + 40 * DAY));
    expect(st.gross).toBe(45000 * 2 + 18000);
    expect(st.fee).toBe(10800);
    // 지급대상 97,200 → 소득세 2,910 + 지방세 290
    expect(st.withholding).toBe(3200);
    expect(st.net).toBe(97200 - 3200);
    // 같은 건은 두 번 정산되지 않는다
    expect(await buildSettlements(adminId, new Date(T0.getTime() + 40 * DAY))).toHaveLength(0);
  });
});
