import { db } from "@/lib/db";
import { requireCoach } from "@/lib/coach-page";
import { Badge, Card, PageTitle, Table } from "@/components/ui";
import { CoachTabs } from "@/components/coach-tabs";
import { BOOKING_STATUS, CONSUMED_STATUSES, DISPUTE_WINDOW_HOURS } from "@/lib/constants";
import { feeOf } from "@/lib/policy/settlement";
import { fmtDateKST, fmtKST, HOUR, won } from "@/lib/time";

export default async function CoachSettlements() {
  const { coach } = await requireCoach("/coach/settlements");
  const now = new Date();
  const [settlements, pending] = await Promise.all([
    db.settlement.findMany({ where: { coachId: coach.id }, include: { items: { include: { booking: { include: { slot: true } } } } }, orderBy: { createdAt: "desc" } }),
    db.booking.findMany({
      where: { slot: { coachId: coach.id }, status: { in: [...CONSUMED_STATUSES] }, settlementItem: null },
      include: { slot: true, student: true, pass: { include: { order: true } } },
      orderBy: { slot: { startAt: "asc" } },
    }),
  ]);
  const pendingNet = pending.reduce((s, b) => s + (b.pass ? b.pass.order.unitPrice - feeOf(b.pass.order.unitPrice, b.pass.order.feeRate) : 0), 0);

  return (
    <div>
      <PageTitle sub="레슨 종료 48시간 후(이의제기 기간) 정산 대상이 되고, 매주 정산됩니다.">코치센터</PageTitle>
      <CoachTabs current="/coach/settlements" status={coach.status} />
      <Card className="mb-5 flex items-center justify-between">
        <div>
          <div className="text-sm text-slate-500">정산 대기 (수수료 차감, 세전)</div>
          <div className="text-2xl font-black">{won(pendingNet)}</div>
        </div>
        <div className="text-right text-xs text-slate-400">{pending.length}건<br />{coach.taxType === "INDIVIDUAL" ? "지급 시 3.3% 원천징수" : "사업자: 세금계산서 발행"}</div>
      </Card>

      <h2 className="mb-2 font-bold">정산 대기 내역</h2>
      <Table
        head={["레슨", "수강자", "상태", "금액", "정산 가능"]}
        rows={pending.map((b) => {
          const ready = b.slot.endAt.getTime() + DISPUTE_WINDOW_HOURS * HOUR <= now.getTime() && !b.disputed;
          return [
            fmtKST(b.slot.startAt), b.student.name, BOOKING_STATUS[b.status],
            <span key="a" className="whitespace-nowrap">{won(b.pass?.order.unitPrice ?? 0)}</span>,
            b.disputed ? <Badge key="d" tone="red">이의제기 확인 중</Badge> : ready ? <Badge key="r" tone="green">다음 정산</Badge> : <Badge key="w">{fmtKST(new Date(b.slot.endAt.getTime() + DISPUTE_WINDOW_HOURS * HOUR))} 이후</Badge>,
          ];
        })}
      />

      <h2 className="mb-2 mt-8 font-bold">정산 내역</h2>
      <Table
        head={["정산일", "건수", "레슨 금액", "수수료", "원천징수", "지급액", "상태"]}
        rows={settlements.map((s) => [
          fmtDateKST(s.createdAt), `${s.items.length}건`, won(s.gross), `−${won(s.fee)}`, `−${won(s.withholding)}`,
          <b key="n" className="whitespace-nowrap">{won(s.net)}</b>,
          s.status === "PAID" ? <Badge key="p" tone="green">지급 완료 {s.paidAt ? fmtDateKST(s.paidAt) : ""}</Badge> : <Badge key="w" tone="amber">지급 예정</Badge>,
        ])}
      />
    </div>
  );
}
