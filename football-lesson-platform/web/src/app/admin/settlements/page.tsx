import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { buildSettlementsAction, markPaidAction } from "@/app/actions/admin";
import { collectSettleable } from "@/lib/services/settlement";
import { Badge, Button, Card, Empty, Flash, Input, PageTitle } from "@/components/ui";
import { AdminTabs } from "@/components/admin-tabs";
import { BOOKING_STATUS } from "@/lib/constants";
import { fmtDateKST, fmtKST, won } from "@/lib/time";

export default async function AdminSettlements({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await requireUser("admin", "/admin/settlements");
  const [{ lessons, penalties }, settlements] = await Promise.all([
    collectSettleable(),
    db.settlement.findMany({
      include: { coach: { include: { user: { select: { name: true } } } }, items: { include: { booking: { include: { slot: true, student: true } }, refund: true } } },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 50,
    }),
  ]);
  const drafts = settlements.filter((s) => s.status === "DRAFT");
  const paid = settlements.filter((s) => s.status === "PAID");

  return (
    <div>
      <PageTitle sub="레슨 종료 후 48시간이 지나고 이의제기가 없는 건만 정산됩니다.">관리자</PageTitle>
      <AdminTabs current="/admin/settlements" />
      <Flash sp={sp} />
      <Card className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm">정산 가능: 레슨 <b>{lessons.length}건</b> · 위약금 <b>{penalties.length}건</b></div>
        <form action={buildSettlementsAction}><Button disabled={!lessons.length && !penalties.length}>코치별 정산서 만들기</Button></form>
      </Card>

      <h2 className="mb-2 font-bold">지급 대기</h2>
      {drafts.length === 0 && <Empty>지급 대기 중인 정산서가 없습니다.</Empty>}
      <div className="space-y-3">
        {drafts.map((s) => (
          <Card key={s.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold">{s.coach.user.name} 코치 <span className="text-sm font-normal text-slate-400">{fmtDateKST(s.periodStart)}–{fmtDateKST(s.periodEnd)}</span></span>
              <span className="text-xl font-black">{won(s.net)}</span>
            </div>
            <div className="mt-1 text-sm text-slate-500">
              레슨 금액 {won(s.gross)} − 수수료 {won(s.fee)} − 원천징수 {won(s.withholding)} · 입금 계좌 {s.coach.bankName} {s.coach.bankAccount} ({s.coach.bankHolder})
            </div>
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer text-slate-500">내역 {s.items.length}건</summary>
              <ul className="mt-2 space-y-1">
                {s.items.map((i) => (
                  <li key={i.id} className="flex justify-between gap-2">
                    <span>{i.kind === "LESSON" && i.booking ? `${fmtKST(i.booking.slot.startAt)} ${i.booking.student.name} (${BOOKING_STATUS[i.booking.status]})` : "환불 위약금"}</span>
                    <span>{won(i.gross)} <span className="text-slate-400">(수수료 {won(i.fee)})</span></span>
                  </li>
                ))}
              </ul>
            </details>
            <form action={markPaidAction} className="mt-3 flex gap-2">
              <input type="hidden" name="settlementId" value={s.id} />
              <Input name="payoutRef" placeholder="이체 메모 또는 지급대행 ID" required />
              <Button>지급 완료</Button>
            </form>
          </Card>
        ))}
      </div>

      <h2 className="mb-2 mt-8 font-bold">지급 완료</h2>
      <div className="space-y-1">
        {paid.map((s) => (
          <div key={s.id} className="flex justify-between rounded-xl bg-white px-4 py-2 text-sm shadow-sm">
            <span>{s.coach.user.name} · {s.paidAt && fmtDateKST(s.paidAt)} · {s.payoutRef}</span>
            <span><b>{won(s.net)}</b> <Badge tone="green">완료</Badge></span>
          </div>
        ))}
        {paid.length === 0 && <p className="text-sm text-slate-400">내역이 없습니다.</p>}
      </div>
    </div>
  );
}
