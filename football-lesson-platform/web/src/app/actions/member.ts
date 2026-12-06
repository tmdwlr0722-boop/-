"use server";
import { getAb, trackAb } from "@/lib/ab";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { attempt, int, safeNext, str, UserError } from "@/lib/action-utils";
import { paymentProvider } from "@/lib/payments";
import {
  bookWithPass,
  cancelByMember,
  confirmOrderPaid,
  disputeBooking,
  previewRefund,
  startCheckout,
} from "@/lib/services/booking";
import { TICKET_CATEGORIES } from "@/lib/constants";
import { RULE_LABEL } from "@/lib/policy/refund";
import { won } from "@/lib/time";

export async function addStudentAction(fd: FormData) {
  const u = await requireUser(undefined, "/my/students");
  await attempt("/my/students", async () => {
    const name = str(fd, "name", { label: "이름", max: 30 });
    const birthYear = int(fd, "birthYear", "출생연도", 1940, new Date().getFullYear());
    const notes = str(fd, "notes", { required: false, max: 300 });
    await db.student.create({ data: { guardianId: u.id, name, birthYear, notes: notes || null } });
    const next = safeNext(fd.get("next"));
    return next !== "/" ? { to: next } : "수강자를 등록했습니다.";
  });
}

async function abVariantForOrder() {
  const ab = await getAb();
  return ab.forced || !ab.visitorId ? null : ab.variant; // 강제 지정(?ab=) 방문은 실험 집계에서 제외
}

export async function startCheckoutAction(fd: FormData) {
  const productId = str(fd, "productId");
  const u = await requireUser(undefined, `/book/${productId}`);
  await attempt(`/book/${productId}`, async () => {
    const slotId = str(fd, "slotId", { label: "레슨 시간" });
    const studentId = str(fd, "studentId", { label: "수강자" });
    let utm: { s?: string; c?: string } = {};
    try {
      utm = JSON.parse((await cookies()).get("ku_utm")?.value ?? "{}");
    } catch {}
    const order = await startCheckout({
      userId: u.id, productId, slotId, studentId, agreed: fd.get("agree") === "on", utmSource: utm.s, utmCampaign: utm.c, abVariant: await abVariantForOrder(),
    });
    await trackAb("START_CHECKOUT", u.id);
    return { to: `/checkout/${order.id}` };
  });
}

/** 개발용 가짜 결제 (토스 키가 없을 때만 허용) */
export async function mockPayAction(fd: FormData) {
  const orderId = str(fd, "orderId");
  const u = await requireUser(undefined, `/checkout/${orderId}`);
  await attempt(`/checkout/${orderId}`, async () => {
    if (paymentProvider() !== "MOCK") throw new UserError("테스트 결제를 사용할 수 없습니다.");
    const order = await db.order.findFirst({ where: { id: orderId, userId: u.id } });
    if (!order) throw new UserError("주문을 찾을 수 없습니다.");
    await confirmOrderPaid(order.id, { provider: "MOCK", providerKey: `mock_${order.id}`, amount: order.amount });
    await trackAb("PAID", u.id);
    return { to: `/checkout/done?order=${order.id}` };
  });
}

export async function bookWithPassAction(fd: FormData) {
  const passId = str(fd, "passId");
  const u = await requireUser(undefined, `/my/passes/${passId}`);
  await attempt(`/my/passes/${passId}`, async () => {
    await bookWithPass({ userId: u.id, passId, slotId: str(fd, "slotId", { label: "레슨 시간" }) });
    return "예약이 확정되었습니다.";
  });
}

export async function cancelBookingAction(fd: FormData) {
  const u = await requireUser(undefined, "/my");
  await attempt("/my", async () => {
    const type = await cancelByMember({ userId: u.id, bookingId: str(fd, "bookingId") });
    return type === "FREE" ? "예약을 취소했습니다. 회차가 복원되었습니다." : "예약을 취소했습니다. (24시간 이내 취소로 1회 차감)";
  });
}

export async function disputeAction(fd: FormData) {
  const u = await requireUser(undefined, "/my");
  await attempt("/my", async () => {
    await disputeBooking({ userId: u.id, bookingId: str(fd, "bookingId"), reason: str(fd, "reason", { label: "사유", max: 1000 }) });
    return "이의제기가 접수되었습니다. 운영팀이 확인 후 연락드립니다.";
  });
}

/** 환불 신청: 규정에 따른 예상 환불액을 계산해 CS 티켓으로 접수 → 관리자가 실행 */
export async function requestRefundAction(fd: FormData) {
  const passId = str(fd, "passId");
  const u = await requireUser(undefined, `/my/passes/${passId}`);
  await attempt(`/my/passes/${passId}`, async () => {
    const pv = await previewRefund(passId);
    if (pv.pass.order.userId !== u.id) throw new UserError("본인 수강권만 환불 신청할 수 있습니다.");
    if (pv.pass.status !== "ACTIVE") throw new UserError("환불 신청할 수 없는 수강권입니다.");
    const open = await db.ticket.findFirst({ where: { userId: u.id, category: "REFUND", status: { not: "CLOSED" }, bookingId: passId } });
    if (open) throw new UserError("이미 환불 신청이 접수되어 있습니다.");
    const reason = str(fd, "reason", { label: "환불 사유", max: 1000 });
    await db.ticket.create({
      data: {
        userId: u.id,
        category: "REFUND",
        title: `[환불 신청] ${pv.pass.order.product.title}`,
        bookingId: passId, // 환불 티켓은 수강권 ID를 연결
        messages: {
          create: {
            authorId: u.id,
            body: `${reason}\n\n— 자동 계산: ${RULE_LABEL[pv.rule]} / 사용 ${pv.usedCount}회 / 예상 환불액 ${won(pv.refund)}`,
          },
        },
      },
    });
    return "환불 신청이 접수되었습니다. 영업일 기준 3일 이내 처리됩니다.";
  });
}

export async function createTicketAction(fd: FormData) {
  const u = await requireUser(undefined, "/my/inquiries");
  await attempt("/my/inquiries", async () => {
    const category = str(fd, "category");
    if (!(category in TICKET_CATEGORIES)) throw new UserError("문의 유형을 선택해 주세요.");
    await db.ticket.create({
      data: {
        userId: u.id,
        category,
        title: str(fd, "title", { label: "제목", max: 100 }),
        messages: { create: { authorId: u.id, body: str(fd, "body", { label: "내용", max: 3000 }) } },
      },
    });
    return "문의가 접수되었습니다.";
  });
}

export async function replyTicketAction(fd: FormData) {
  const ticketId = str(fd, "ticketId");
  const u = await requireUser(undefined, "/my/inquiries");
  await attempt(`/my/inquiries?open=${ticketId}`, async () => {
    const t = await db.ticket.findFirst({ where: { id: ticketId, userId: u.id } });
    if (!t) throw new UserError("문의를 찾을 수 없습니다.");
    await db.$transaction([
      db.ticketMessage.create({ data: { ticketId, authorId: u.id, body: str(fd, "body", { label: "내용", max: 3000 }) } }),
      db.ticket.update({ where: { id: ticketId }, data: { status: "OPEN" } }),
    ]);
    return "답글을 남겼습니다.";
  });
}
