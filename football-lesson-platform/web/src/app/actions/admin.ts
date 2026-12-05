"use server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { attempt, str, UserError } from "@/lib/action-utils";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { setDefaultFeeRate } from "@/lib/settings";
import { syncCoachSlots } from "@/lib/services/slots";
import { adminResolveBooking, executePassRefund, releaseExpiredHolds } from "@/lib/services/booking";
import { buildSettlements, markSettlementPaid } from "@/lib/services/settlement";
import { won } from "@/lib/time";

const admin = (next: string) => requireUser("admin", next);

export async function reviewCoachAction(fd: FormData) {
  const a = await admin("/admin/coaches");
  await attempt("/admin/coaches", async () => {
    const decision = str(fd, "decision");
    const note = str(fd, "note", { required: false, max: 500 });
    const c = await db.coachProfile.findUnique({ where: { id: str(fd, "coachId") }, include: { user: true } });
    if (!c) throw new UserError("코치를 찾을 수 없습니다.");
    const status = { approve: "APPROVED", reject: "REJECTED", suspend: "SUSPENDED" }[decision];
    if (!status) throw new UserError("잘못된 요청입니다.");
    const roles = new Set(c.user.roles.split(","));
    if (status === "APPROVED") roles.add("coach");
    else roles.delete("coach");
    await db.$transaction([
      db.coachProfile.update({ where: { id: c.id }, data: { status, reviewNote: note || null, approvedAt: status === "APPROVED" ? new Date() : c.approvedAt } }),
      db.user.update({ where: { id: c.userId }, data: { roles: [...roles].join(",") } }),
      ...(status === "APPROVED" ? [db.career.updateMany({ where: { coachId: c.id, proofUrl: { not: null } }, data: { verified: true } })] : []),
    ]);
    if (status === "APPROVED") await syncCoachSlots(c.id);
    await audit(a.id, `COACH_${status}`, c.id, { note });
    await notify(c.userId, `COACH_${status}`, { APPROVED: "[킥업] 코치 승인이 완료되었습니다. 코치센터에서 상품과 가능 시간을 등록해 주세요.", REJECTED: `[킥업] 코치 신청이 반려되었습니다. ${note}`, SUSPENDED: `[킥업] 코치 활동이 일시 중지되었습니다. ${note}` }[status]!);
    return "처리했습니다.";
  });
}

export async function setFeeRateAction(fd: FormData) {
  const a = await admin("/admin/settings");
  await attempt("/admin/settings", async () => {
    const coachId = str(fd, "coachId", { required: false });
    const clear = !!coachId && fd.get("clear") === "on";
    const pct = clear ? 0 : Number(str(fd, "pct", { label: "수수료율" }));
    if (!(pct >= 0 && pct <= 50)) throw new UserError("수수료율은 0~50% 사이로 입력해 주세요.");
    if (coachId) {
      await db.coachProfile.update({ where: { id: coachId }, data: { feeRate: clear ? null : pct / 100 } });
      await audit(a.id, "COACH_FEE_RATE", coachId, { pct: clear ? null : pct });
    } else {
      await setDefaultFeeRate(pct / 100);
      await audit(a.id, "DEFAULT_FEE_RATE", "-", { pct });
    }
    return "수수료율을 저장했습니다. (새 주문부터 적용)";
  });
}

export async function resolveBookingAction(fd: FormData) {
  const a = await admin("/admin/bookings");
  await attempt("/admin/bookings", async () => {
    const action = str(fd, "action") as "WAIVE" | "UPHOLD";
    if (!["WAIVE", "UPHOLD"].includes(action)) throw new UserError("잘못된 요청입니다.");
    await adminResolveBooking({ adminId: a.id, bookingId: str(fd, "bookingId"), action });
    return action === "WAIVE" ? "차감을 면제하고 회차를 복원했습니다." : "레슨을 정상 처리로 확정했습니다.";
  });
}

export async function executeRefundAction(fd: FormData) {
  const a = await admin("/admin/refunds");
  await attempt("/admin/refunds", async () => {
    const passId = str(fd, "passId");
    const pv = await executePassRefund({ adminId: a.id, passId, coachFault: fd.get("coachFault") === "on", reason: str(fd, "reason", { label: "사유", max: 200 }) });
    // 연결된 환불 티켓 종결
    await db.ticket.updateMany({ where: { category: "REFUND", bookingId: passId, status: { not: "CLOSED" } }, data: { status: "CLOSED" } });
    return `환불 완료: ${won(pv.refund)} (위약금 ${won(pv.penalty)})`;
  });
}

export async function buildSettlementsAction() {
  const a = await admin("/admin/settlements");
  await attempt("/admin/settlements", async () => {
    const created = await buildSettlements(a.id);
    return created.length ? `정산서 ${created.length}건을 만들었습니다.` : "정산할 내역이 없습니다.";
  });
}

export async function markPaidAction(fd: FormData) {
  const a = await admin("/admin/settlements");
  await attempt("/admin/settlements", async () => {
    await markSettlementPaid(a.id, str(fd, "settlementId"), str(fd, "payoutRef", { label: "이체 메모/지급 ID", max: 100 }));
    return "지급 완료로 처리했습니다.";
  });
}

export async function adminReplyTicketAction(fd: FormData) {
  const a = await admin("/admin/tickets");
  const ticketId = str(fd, "ticketId");
  await attempt(`/admin/tickets?open=${ticketId}`, async () => {
    const t = await db.ticket.findUnique({ where: { id: ticketId } });
    if (!t) throw new UserError("문의를 찾을 수 없습니다.");
    const close = fd.get("close") === "on";
    const body = str(fd, "body", { required: !close, max: 3000 });
    if (body) await db.ticketMessage.create({ data: { ticketId, authorId: a.id, body } });
    await db.ticket.update({ where: { id: ticketId }, data: { status: close ? "CLOSED" : "ANSWERED" } });
    if (body) await notify(t.userId, "TICKET_ANSWERED", `[킥업] 문의에 답변이 등록되었습니다: ${t.title}`);
    return "저장했습니다.";
  });
}

export async function runMaintenanceAction() {
  await admin("/admin");
  await attempt("/admin", async () => {
    const n = await releaseExpiredHolds();
    return `결제 대기 만료 ${n}건 정리`;
  });
}
