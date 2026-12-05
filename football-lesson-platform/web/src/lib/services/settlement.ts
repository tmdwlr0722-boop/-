import { db } from "../db";
import { CONSUMED_STATUSES, DISPUTE_WINDOW_HOURS } from "../constants";
import { feeOf, summarize } from "../policy/settlement";
import { HOUR } from "../time";
import { audit } from "../audit";
import { notify } from "../notify";
import { won } from "../time";

/**
 * 정산 대상 모으기
 * - 레슨: 회차 사용(완료·노쇼·당일취소) + 종료 후 48시간 경과 + 이의제기 없음 + 미정산
 * - 위약금: 환불 시 공제한 10% 위약금 (미정산)
 */
export async function collectSettleable(now = new Date()) {
  const cutoff = new Date(now.getTime() - DISPUTE_WINDOW_HOURS * HOUR);
  const lessons = await db.booking.findMany({
    where: {
      status: { in: [...CONSUMED_STATUSES] },
      disputed: false,
      settlementItem: null,
      slot: { endAt: { lte: cutoff } },
      passId: { not: null },
    },
    include: { slot: true, pass: { include: { order: true } } },
  });
  const penalties = await db.refund.findMany({
    where: { penalty: { gt: 0 }, settlementItem: null },
    include: { payment: { include: { order: { include: { product: true } } } } },
  });
  return { lessons, penalties };
}

/** 관리자: 정산서(DRAFT) 생성. 코치별로 1건 */
export async function buildSettlements(adminId: string, now = new Date()) {
  const { lessons, penalties } = await collectSettleable(now);
  type Line = { kind: "LESSON" | "PENALTY"; bookingId?: string; refundId?: string; gross: number; feeRate: number; at: Date };
  const byCoach = new Map<string, Line[]>();
  const push = (coachId: string, l: Line) => byCoach.set(coachId, [...(byCoach.get(coachId) ?? []), l]);

  for (const b of lessons) {
    push(b.slot.coachId, { kind: "LESSON", bookingId: b.id, gross: b.pass!.order.unitPrice, feeRate: b.pass!.order.feeRate, at: b.slot.startAt });
  }
  for (const r of penalties) {
    push(r.payment.order.product.coachId, { kind: "PENALTY", refundId: r.id, gross: r.penalty, feeRate: r.payment.order.feeRate, at: r.createdAt });
  }

  const created = [];
  for (const [coachId, lines] of byCoach) {
    const coach = await db.coachProfile.findUniqueOrThrow({ where: { id: coachId } });
    const s = summarize(lines, coach.taxType);
    const times = lines.map((l) => l.at.getTime());
    const st = await db.settlement.create({
      data: {
        coachId,
        periodStart: new Date(Math.min(...times)),
        periodEnd: new Date(Math.max(...times)),
        ...s,
        items: {
          create: lines.map((l) => ({ kind: l.kind, bookingId: l.bookingId, refundId: l.refundId, gross: l.gross, fee: feeOf(l.gross, l.feeRate) })),
        },
      },
    });
    created.push(st);
  }
  await audit(adminId, "SETTLEMENT_BUILD", "-", { count: created.length });
  return created;
}

/**
 * 관리자: 지급 완료 처리.
 * 운영 전환 시 여기서 토스페이먼츠 지급대행 API를 호출하고 payoutRef 에 지급 ID를 저장한다.
 */
export async function markSettlementPaid(adminId: string, settlementId: string, payoutRef: string, now = new Date()) {
  const st = await db.settlement.findUniqueOrThrow({ where: { id: settlementId }, include: { coach: true } });
  if (st.status === "PAID") return st;
  const r = await db.settlement.update({ where: { id: st.id }, data: { status: "PAID", paidAt: now, payoutRef } });
  await audit(adminId, "SETTLEMENT_PAID", st.id, { net: st.net, payoutRef });
  await notify(st.coach.userId, "SETTLED", `[킥업] 정산금 ${won(st.net)}이 지급되었습니다.`);
  return r;
}
