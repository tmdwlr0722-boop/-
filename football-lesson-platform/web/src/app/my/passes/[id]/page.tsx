import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { openSlots } from "@/lib/queries";
import { bookWithPassAction, requestRefundAction } from "@/app/actions/member";
import { previewRefund } from "@/lib/services/booking";
import { RULE_LABEL } from "@/lib/policy/refund";
import { Badge, Button, Card, Flash, PageTitle, Textarea } from "@/components/ui";
import { SlotPicker } from "@/components/slot-picker";
import { BOOKING_STATUS } from "@/lib/constants";
import { fmtDateKST, fmtKST, won } from "@/lib/time";

export default async function PassPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const sp = await searchParams;
  const u = await requireUser(undefined, `/my/passes/${id}`);
  const pass = await db.pass.findFirst({
    where: { id, order: { userId: u.id } },
    include: { student: true, order: { include: { product: { include: { coach: { include: { user: { select: { name: true } } } } } } } }, bookings: { include: { slot: true }, orderBy: { slot: { startAt: "asc" } } } },
  });
  if (!pass) notFound();
  const product = pass.order.product;
  const active = pass.status === "ACTIVE";
  const [slots, pv, openRefund] = await Promise.all([
    active && pass.remaining > 0 ? openSlots(product.coachId, { group: product.kind === "GROUP" }) : Promise.resolve([]),
    active ? previewRefund(pass.id) : Promise.resolve(null),
    db.ticket.findFirst({ where: { category: "REFUND", bookingId: pass.id, status: { not: "CLOSED" } } }),
  ]);
  const shown = pass.bookings.filter((b) => !["HELD", "EXPIRED"].includes(b.status));

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageTitle sub={`${product.coach.user.name} 코치 · 수강자 ${pass.student.name} · ${fmtDateKST(pass.expiresAt)}까지`}>{product.title}</PageTitle>
      <Flash sp={sp} />
      <Card className="flex items-center justify-between">
        <span>남은 회차</span>
        <span className="text-2xl font-black">{pass.remaining}<span className="text-base font-normal text-slate-400"> / {pass.total}</span></span>
      </Card>

      {active && pass.remaining > 0 && (
        <Card>
          <h2 className="mb-3 font-bold">다음 레슨 예약</h2>
          <form action={bookWithPassAction} className="space-y-3">
            <input type="hidden" name="passId" value={pass.id} />
            <SlotPicker slots={slots} />
            {slots.length > 0 && <Button className="w-full">이 시간으로 예약</Button>}
          </form>
        </Card>
      )}

      <Card>
        <h2 className="mb-2 font-bold">회차 내역</h2>
        <ul className="divide-y divide-slate-100 text-sm">
          {shown.map((b) => (
            <li key={b.id} className="flex justify-between py-2">
              <span>{fmtKST(b.slot.startAt)}</span>
              <Badge>{BOOKING_STATUS[b.status]}</Badge>
            </li>
          ))}
          {shown.length === 0 && <li className="py-2 text-slate-400">아직 예약한 레슨이 없습니다.</li>}
        </ul>
      </Card>

      {pv && (
        <Card>
          <h2 className="mb-2 font-bold">환불 신청</h2>
          <div className="rounded-xl bg-slate-50 p-3 text-sm">
            <div className="flex justify-between"><span>결제 금액</span><span>{won(pass.order.amount)}</span></div>
            <div className="flex justify-between"><span>사용 {pv.usedCount}회 (회당 {won(pass.order.unitPrice)})</span><span>−{won(pv.usedAmount)}</span></div>
            <div className="flex justify-between"><span>위약금</span><span>−{won(pv.penalty)}</span></div>
            <div className="mt-1 flex justify-between border-t border-slate-200 pt-1 font-bold"><span>예상 환불액</span><span>{won(pv.refund)}</span></div>
            <p className="mt-1 text-xs text-slate-500">{RULE_LABEL[pv.rule]} · 예정된 레슨은 환불 시 함께 취소됩니다.</p>
          </div>
          {openRefund ? (
            <p className="mt-3 text-sm text-amber-700">환불 신청이 접수되어 처리 중입니다.</p>
          ) : (
            <form action={requestRefundAction} className="mt-3 space-y-2">
              <input type="hidden" name="passId" value={pass.id} />
              <Textarea name="reason" rows={2} placeholder="환불 사유" required />
              <Button variant="danger" className="w-full">환불 신청</Button>
            </form>
          )}
        </Card>
      )}
    </div>
  );
}
