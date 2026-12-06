/**
 * 예약·결제·취소·환불 도메인 로직.
 * next/headers 에 의존하지 않으므로 테스트에서 직접 호출할 수 있다.
 * 권한 검증(누가 호출하는지)은 호출하는 서버 액션에서 하고, 여기서는 "소유 관계"를 다시 확인한다.
 */
import { Prisma } from "@prisma/client";
import { db } from "../db";
import { CONSUMED_STATUSES, HOLD_MINUTES } from "../constants";
import { computePassRefund, FREE_CANCEL_HOURS, memberCancelType, unitPriceOf } from "../policy/refund";
import { getDefaultFeeRate } from "../settings";
import { notify } from "../notify";
import { audit } from "../audit";
import { cancelPayment, ConfirmResult } from "../payments";
import { DAY, fmtKST, HOUR, won } from "../time";

type Tx = Prisma.TransactionClient;

export class BookingError extends Error {}

/** 슬롯 자리 1개 점유. 정원 초과·차단·지난 슬롯이면 실패 (원자적 조건부 업데이트로 중복 예약 방지) */
async function occupySlot(tx: Tx, slotId: string, now: Date) {
  const r = await tx.timeSlot.updateMany({
    where: { id: slotId, blocked: false, startAt: { gt: now }, bookedCount: { lt: tx.timeSlot.fields.capacity } },
    data: { bookedCount: { increment: 1 } },
  });
  if (r.count !== 1) throw new BookingError("이미 마감되었거나 예약할 수 없는 시간입니다.");
}

async function releaseSlot(tx: Tx, slotId: string) {
  await tx.timeSlot.updateMany({ where: { id: slotId, bookedCount: { gt: 0 } }, data: { bookedCount: { decrement: 1 } } });
}

/** 결제 대기 시간이 지난 HELD 예약 해제 */
export async function releaseExpiredHolds(now = new Date()) {
  const expired = await db.booking.findMany({ where: { status: "HELD", holdExpiresAt: { lt: now } } });
  for (const b of expired) {
    await db.$transaction(async (tx) => {
      const r = await tx.booking.updateMany({ where: { id: b.id, status: "HELD" }, data: { status: "EXPIRED" } });
      if (r.count === 1) await releaseSlot(tx, b.slotId);
    });
  }
  return expired.length;
}

/** 1단계: 슬롯 임시 점유 + 주문 생성 */
export async function startCheckout(p: {
  userId: string;
  productId: string;
  slotId: string;
  studentId: string;
  agreed: boolean;
  utmSource?: string | null;
  utmCampaign?: string | null;
  abVariant?: string | null;
  now?: Date;
}) {
  const now = p.now ?? new Date();
  if (!p.agreed) throw new BookingError("취소·환불 규정에 동의해 주세요.");
  await releaseExpiredHolds(now);

  const product = await db.product.findUnique({ where: { id: p.productId }, include: { coach: true } });
  if (!product || !product.active || product.coach.status !== "APPROVED") throw new BookingError("판매 중인 상품이 아닙니다.");
  const student = await db.student.findFirst({ where: { id: p.studentId, guardianId: p.userId } });
  if (!student) throw new BookingError("수강자 정보를 확인해 주세요.");
  const slot = await db.timeSlot.findUnique({ where: { id: p.slotId } });
  if (!slot || slot.coachId !== product.coachId) throw new BookingError("선택한 시간이 올바르지 않습니다.");
  if ((product.kind === "GROUP") !== slot.capacity > 1) throw new BookingError("이 상품으로 예약할 수 없는 시간입니다.");

  const feeRate = product.coach.feeRate ?? (await getDefaultFeeRate());

  return db.$transaction(async (tx) => {
    await occupySlot(tx, slot.id, now);
    const order = await tx.order.create({
      data: {
        userId: p.userId,
        productId: product.id,
        studentId: student.id,
        amount: product.price,
        unitPrice: unitPriceOf(product.price, product.sessionsCount),
        sessionsCount: product.sessionsCount,
        feeRate,
        policyAgreedAt: now,
        utmSource: p.utmSource ?? null,
        utmCampaign: p.utmCampaign ?? null,
        abVariant: p.abVariant ?? null,
      },
    });
    await tx.booking.create({
      data: {
        slotId: slot.id,
        studentId: student.id,
        orderId: order.id,
        status: "HELD",
        holdExpiresAt: new Date(now.getTime() + HOLD_MINUTES * 60000),
      },
    });
    return order;
  });
}

/** 2단계: 결제 승인 후 확정 — 수강권 발급 + 첫 회차 예약 확정 */
export async function confirmOrderPaid(orderId: string, pay: ConfirmResult, now = new Date()) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { product: { include: { coach: true } }, bookings: { include: { slot: true } } },
  });
  if (!order) throw new BookingError("주문을 찾을 수 없습니다.");
  if (order.status === "PAID") return order; // 중복 호출(새로고침 등) 무시
  if (order.status !== "PENDING") throw new BookingError("결제할 수 없는 주문 상태입니다.");
  if (pay.amount !== order.amount) throw new BookingError("결제 금액이 주문 금액과 다릅니다.");

  const held = order.bookings[0];
  let firstBooked = false;

  await db.$transaction(async (tx) => {
    const r = await tx.order.updateMany({ where: { id: order.id, status: "PENDING" }, data: { status: "PAID", paidAt: now } });
    if (r.count !== 1) throw new BookingError("이미 처리된 주문입니다.");
    await tx.payment.create({
      data: { orderId: order.id, provider: pay.provider, providerKey: pay.providerKey, method: pay.method, amount: pay.amount, approvedAt: now, raw: pay.raw },
    });

    if (held) {
      if (held.status === "HELD") {
        firstBooked = true;
      } else if (held.status === "EXPIRED") {
        // 결제가 늦어 점유가 풀린 경우: 자리가 남아 있으면 다시 점유
        try {
          await occupySlot(tx, held.slotId, now);
          firstBooked = true;
        } catch {
          firstBooked = false;
        }
      }
    }

    const pass = await tx.pass.create({
      data: {
        orderId: order.id,
        studentId: order.studentId,
        total: order.sessionsCount,
        remaining: order.sessionsCount - (firstBooked ? 1 : 0),
        expiresAt: new Date(now.getTime() + order.product.validDays * DAY),
      },
    });
    if (held) {
      await tx.booking.update({
        where: { id: held.id },
        data: firstBooked ? { status: "CONFIRMED", passId: pass.id, holdExpiresAt: null } : { status: "EXPIRED", passId: pass.id },
      });
    }
  });

  const when = held ? fmtKST(held.slot.startAt) : "";
  await notify(
    order.userId,
    "ORDER_PAID",
    firstBooked
      ? `[킥업] ${order.product.title} 결제 완료. 첫 레슨 ${when} 예약이 확정되었습니다.`
      : `[킥업] ${order.product.title} 결제 완료. 선택하신 시간이 마감되어 수강권만 발급되었습니다. 다른 시간을 예약해 주세요.`,
  );
  if (firstBooked) await notify(order.product.coach.userId, "NEW_BOOKING", `[킥업] 신규 예약: ${when} ${order.product.title}`);
  return order;
}

/** 보유 수강권으로 다음 회차 예약 */
export async function bookWithPass(p: { userId: string; passId: string; slotId: string; now?: Date }) {
  const now = p.now ?? new Date();
  await releaseExpiredHolds(now);
  const pass = await db.pass.findUnique({ where: { id: p.passId }, include: { order: { include: { product: { include: { coach: true } } } } } });
  if (!pass || pass.order.userId !== p.userId) throw new BookingError("수강권을 찾을 수 없습니다.");
  if (pass.status !== "ACTIVE" || pass.remaining <= 0) throw new BookingError("남은 회차가 없습니다.");
  if (pass.expiresAt < now) throw new BookingError("유효기간이 지난 수강권입니다. 고객센터로 문의해 주세요.");
  const slot = await db.timeSlot.findUnique({ where: { id: p.slotId } });
  const product = pass.order.product;
  if (!slot || slot.coachId !== product.coachId) throw new BookingError("선택한 시간이 올바르지 않습니다.");
  if ((product.kind === "GROUP") !== slot.capacity > 1) throw new BookingError("이 수강권으로 예약할 수 없는 시간입니다.");

  const booking = await db.$transaction(async (tx) => {
    const r = await tx.pass.updateMany({ where: { id: pass.id, remaining: { gt: 0 }, status: "ACTIVE" }, data: { remaining: { decrement: 1 } } });
    if (r.count !== 1) throw new BookingError("남은 회차가 없습니다.");
    await occupySlot(tx, slot.id, now);
    return tx.booking.create({ data: { slotId: slot.id, studentId: pass.studentId, passId: pass.id, status: "CONFIRMED" } });
  });
  await notify(p.userId, "BOOKED", `[킥업] ${fmtKST(slot.startAt)} 레슨 예약 확정 (${product.title})`);
  await notify(product.coach.userId, "NEW_BOOKING", `[킥업] 신규 예약: ${fmtKST(slot.startAt)} ${product.title}`);
  return booking;
}

async function loadBooking(id: string) {
  const b = await db.booking.findUnique({
    where: { id },
    include: { slot: true, settlementItem: true, pass: { include: { order: { include: { product: { include: { coach: true } } } } } } },
  });
  if (!b || !b.pass) throw new BookingError("예약을 찾을 수 없습니다.");
  return b as typeof b & { pass: NonNullable<typeof b.pass> };
}

/** 수강생 취소: 24시간 전 무료(회차 복원), 이후 1회 차감 */
export async function cancelByMember(p: { userId: string; bookingId: string; now?: Date }) {
  const now = p.now ?? new Date();
  const b = await loadBooking(p.bookingId);
  if (b.pass.order.userId !== p.userId) throw new BookingError("본인 예약만 취소할 수 있습니다.");
  if (b.status !== "CONFIRMED") throw new BookingError("취소할 수 없는 예약 상태입니다.");
  const type = memberCancelType(b.slot.startAt, now);
  if (type === "NOT_ALLOWED") throw new BookingError("이미 시작된 레슨은 취소할 수 없습니다.");

  await db.$transaction(async (tx) => {
    const r = await tx.booking.updateMany({
      where: { id: b.id, status: "CONFIRMED" },
      data: { status: type === "FREE" ? "CANCELLED" : "LATE_CANCELLED", cancelledBy: "MEMBER" },
    });
    if (r.count !== 1) throw new BookingError("이미 처리된 예약입니다.");
    await releaseSlot(tx, b.slotId);
    if (type === "FREE") await tx.pass.update({ where: { id: b.passId! }, data: { remaining: { increment: 1 } } });
  });
  await notify(
    b.pass.order.product.coach.userId,
    "MEMBER_CANCELLED",
    `[킥업] ${fmtKST(b.slot.startAt)} 레슨이 수강생 사정으로 취소되었습니다.${type === "LATE" ? " (당일 취소 — 1회 정산 대상)" : ""}`,
  );
  return type;
}

/** 코치 출석 처리: ATTENDED | NO_SHOW | COACH_CANCEL */
export async function markByCoach(p: {
  coachUserId: string;
  bookingId: string;
  result: "ATTENDED" | "NO_SHOW" | "COACH_CANCEL";
  feedback?: string;
  now?: Date;
}) {
  const now = p.now ?? new Date();
  const b = await loadBooking(p.bookingId);
  const coach = b.pass.order.product.coach;
  if (coach.userId !== p.coachUserId) throw new BookingError("본인 레슨만 처리할 수 있습니다.");

  if (p.result === "COACH_CANCEL") {
    if (b.status !== "CONFIRMED") throw new BookingError("취소할 수 없는 예약 상태입니다.");
    const late = b.slot.startAt.getTime() - now.getTime() < FREE_CANCEL_HOURS * HOUR;
    await db.$transaction(async (tx) => {
      await tx.booking.update({ where: { id: b.id }, data: { status: "COACH_CANCELLED", cancelledBy: "COACH", checkedAt: now } });
      await releaseSlot(tx, b.slotId);
      await tx.pass.update({ where: { id: b.passId! }, data: { remaining: { increment: 1 } } });
      if (late) await tx.coachProfile.update({ where: { id: coach.id }, data: { penaltyCount: { increment: 1 } } });
    });
    await notify(
      b.pass.order.userId,
      "COACH_CANCELLED",
      `[킥업] 코치 사정으로 ${fmtKST(b.slot.startAt)} 레슨이 취소되었습니다. 회차가 복원되었으며, 원하시면 해당 회차 환불도 가능합니다.`,
    );
    return;
  }

  if (b.slot.startAt > now) throw new BookingError("레슨 시작 후에 출석 체크할 수 있습니다.");
  if (!["CONFIRMED", "COMPLETED", "NO_SHOW"].includes(b.status)) throw new BookingError("처리할 수 없는 예약 상태입니다.");
  if (b.settlementItem) throw new BookingError("이미 정산된 레슨입니다.");
  await db.booking.update({
    where: { id: b.id },
    data: { status: p.result === "ATTENDED" ? "COMPLETED" : "NO_SHOW", feedback: p.feedback || b.feedback, checkedAt: now },
  });
  if (p.feedback) await notify(b.pass.order.userId, "FEEDBACK", `[킥업] 코치 레슨 피드백이 도착했습니다: ${p.feedback.slice(0, 60)}`);
}

/** 수강생 이의제기 (레슨 종료 후 48시간 이내) */
export async function disputeBooking(p: { userId: string; bookingId: string; reason: string; now?: Date }) {
  const now = p.now ?? new Date();
  const b = await loadBooking(p.bookingId);
  if (b.pass.order.userId !== p.userId) throw new BookingError("본인 예약만 이의제기할 수 있습니다.");
  if (!["COMPLETED", "NO_SHOW", "LATE_CANCELLED"].includes(b.status)) throw new BookingError("이의제기할 수 없는 상태입니다.");
  if (now.getTime() - b.slot.endAt.getTime() > 48 * HOUR) throw new BookingError("이의제기 기간(레슨 후 48시간)이 지났습니다.");
  if (b.settlementItem) throw new BookingError("이미 정산된 레슨입니다. 고객센터로 문의해 주세요.");
  await db.$transaction([
    db.booking.update({ where: { id: b.id }, data: { disputed: true } }),
    db.ticket.create({
      data: {
        userId: p.userId,
        category: "DISPUTE",
        title: `[이의제기] ${fmtKST(b.slot.startAt)} 레슨`,
        bookingId: b.id,
        messages: { create: { authorId: p.userId, body: p.reason } },
      },
    }),
  ]);
}

/** 관리자: 이의제기 판정 / 당일취소·노쇼 면제(기상·질병 등) */
export async function adminResolveBooking(p: { adminId: string; bookingId: string; action: "WAIVE" | "UPHOLD" }) {
  const b = await loadBooking(p.bookingId);
  if (p.action === "UPHOLD") {
    await db.booking.update({ where: { id: b.id }, data: { disputed: false } });
  } else {
    if (!CONSUMED_STATUSES.includes(b.status as (typeof CONSUMED_STATUSES)[number])) throw new BookingError("면제할 수 없는 상태입니다.");
    if (b.settlementItem) throw new BookingError("이미 정산된 레슨입니다.");
    await db.$transaction([
      db.booking.update({ where: { id: b.id }, data: { status: "CANCELLED", cancelledBy: "ADMIN", disputed: false, cancelReason: "관리자 면제" } }),
      db.pass.update({ where: { id: b.passId! }, data: { remaining: { increment: 1 } } }),
    ]);
    await notify(b.pass.order.userId, "WAIVED", `[킥업] ${fmtKST(b.slot.startAt)} 레슨 차감이 면제되어 회차가 복원되었습니다.`);
  }
  await audit(p.adminId, `BOOKING_${p.action}`, b.id);
}

/** 수강권 사용 현황 (환불 계산용) */
export async function passUsage(passId: string) {
  const pass = await db.pass.findUnique({ where: { id: passId }, include: { order: { include: { payment: true, product: true } }, bookings: true } });
  if (!pass) throw new BookingError("수강권을 찾을 수 없습니다.");
  const usedCount = pass.bookings.filter((b) => (CONSUMED_STATUSES as readonly string[]).includes(b.status)).length;
  return { pass, usedCount };
}

export async function previewRefund(passId: string, now = new Date(), coachFault = false) {
  const { pass, usedCount } = await passUsage(passId);
  if (!pass.order.paidAt) throw new BookingError("결제되지 않은 수강권입니다.");
  return {
    pass,
    usedCount,
    ...computePassRefund({ amount: pass.order.amount, unitPrice: pass.order.unitPrice, usedCount, paidAt: pass.order.paidAt, now, coachFault }),
  };
}

/** 관리자: 수강권 환불 실행 (남은 확정 예약은 모두 무료 취소) */
export async function executePassRefund(p: { adminId: string; passId: string; coachFault: boolean; reason: string; now?: Date }) {
  const now = p.now ?? new Date();
  const pv = await previewRefund(p.passId, now, p.coachFault);
  const { pass } = pv;
  if (pass.status !== "ACTIVE") throw new BookingError("이미 환불되었거나 사용할 수 없는 수강권입니다.");
  const payment = pass.order.payment;
  if (!payment) throw new BookingError("결제 정보가 없습니다.");

  // 1) PG 취소를 먼저 시도 — 실패하면 DB는 그대로 둔다
  await cancelPayment(payment.provider, payment.providerKey, pv.refund, p.reason, `refund-${pass.id}`);

  // 2) DB 반영
  const upcoming = pass.bookings.filter((b) => b.status === "CONFIRMED");
  await db.$transaction(async (tx) => {
    const r = await tx.pass.updateMany({ where: { id: pass.id, status: "ACTIVE" }, data: { status: "REFUNDED", remaining: 0 } });
    if (r.count !== 1) throw new BookingError("이미 처리된 수강권입니다.");
    for (const b of upcoming) {
      await tx.booking.update({ where: { id: b.id }, data: { status: "CANCELLED", cancelledBy: "ADMIN", cancelReason: "수강권 환불" } });
      await releaseSlot(tx, b.slotId);
    }
    await tx.refund.create({ data: { paymentId: payment.id, amount: pv.refund, penalty: pv.penalty, reason: p.reason, rule: pv.rule, processedBy: p.adminId } });
    await tx.order.update({ where: { id: pass.orderId }, data: { status: pv.refund === pass.order.amount ? "REFUNDED" : "PARTIALLY_REFUNDED" } });
  });
  await audit(p.adminId, "PASS_REFUND", pass.id, { refund: pv.refund, penalty: pv.penalty, rule: pv.rule });
  await notify(pass.order.userId, "REFUNDED", `[킥업] 환불이 처리되었습니다: ${won(pv.refund)} (영업일 기준 3일 이내 결제수단으로 환급)`);
  return pv;
}
