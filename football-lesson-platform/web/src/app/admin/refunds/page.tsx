import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { executeRefundAction } from "@/app/actions/admin";
import { previewRefund } from "@/lib/services/booking";
import { RULE_LABEL, type RefundRule } from "@/lib/policy/refund";
import { Button, Card, Empty, Flash, Input, PageTitle, Table } from "@/components/ui";
import { AdminTabs } from "@/components/admin-tabs";
import { fmtKST, won } from "@/lib/time";

export default async function AdminRefunds({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await requireUser("admin", "/admin/refunds");
  const [tickets, done] = await Promise.all([
    db.ticket.findMany({ where: { category: "REFUND", status: { not: "CLOSED" } }, include: { user: { select: { name: true, phone: true } }, messages: { orderBy: { createdAt: "asc" }, take: 1 } }, orderBy: { createdAt: "asc" } }),
    db.refund.findMany({ include: { payment: { include: { order: { include: { product: true, user: { select: { name: true } } } } } } }, orderBy: { createdAt: "desc" }, take: 50 }),
  ]);
  const requests = await Promise.all(
    tickets.map(async (t) => ({ t, pv: t.bookingId ? await previewRefund(t.bookingId).catch(() => null) : null, pvFault: t.bookingId ? await previewRefund(t.bookingId, new Date(), true).catch(() => null) : null })),
  );

  return (
    <div>
      <PageTitle sub="규정에 따라 자동 계산됩니다. 결제 취소는 결제사(PG)로 바로 요청됩니다.">관리자</PageTitle>
      <AdminTabs current="/admin/refunds" />
      <Flash sp={sp} />
      <h2 className="mb-2 font-bold">환불 신청</h2>
      {requests.length === 0 && <Empty>대기 중인 환불 신청이 없습니다.</Empty>}
      <div className="space-y-3">
        {requests.map(({ t, pv, pvFault }) => (
          <Card key={t.id}>
            <div className="flex flex-wrap justify-between gap-2">
              <span className="font-semibold">{t.title}</span>
              <span className="text-xs text-slate-400">{t.user.name} · {t.user.phone} · {fmtKST(t.createdAt)}</span>
            </div>
            <p className="mt-2 whitespace-pre-line rounded-xl bg-slate-50 p-3 text-sm">{t.messages[0]?.body}</p>
            {pv && pv.pass.status === "ACTIVE" ? (
              <>
                <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 p-3">
                    <div className="text-xs text-slate-500">규정 적용 · {RULE_LABEL[pv.rule]}</div>
                    <div className="mt-1">결제 {won(pv.pass.order.amount)} · 사용 {pv.usedCount}회 · 위약금 {won(pv.penalty)}</div>
                    <div className="mt-1 text-lg font-black">환불 {won(pv.refund)}</div>
                  </div>
                  {pvFault && (
                    <div className="rounded-xl border border-slate-200 p-3">
                      <div className="text-xs text-slate-500">코치 귀책 시</div>
                      <div className="mt-1">위약금 없음</div>
                      <div className="mt-1 text-lg font-black">환불 {won(pvFault.refund)}</div>
                    </div>
                  )}
                </div>
                <form action={executeRefundAction} className="mt-3 flex flex-wrap items-center gap-2">
                  <input type="hidden" name="passId" value={pv.pass.id} />
                  <Input name="reason" placeholder="처리 사유 (예: 고객 단순 변심)" className="min-w-52 flex-1" required />
                  <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="coachFault" />코치 귀책</label>
                  <Button variant="danger">환불 실행</Button>
                </form>
              </>
            ) : (
              <p className="mt-2 text-sm text-slate-500">이미 처리되었거나 환불할 수 없는 수강권입니다. CS 탭에서 종결해 주세요.</p>
            )}
          </Card>
        ))}
      </div>
      <h2 className="mb-2 mt-8 font-bold">처리 내역</h2>
      <Table
        head={["처리일", "회원", "상품", "환불액", "위약금", "규정", "사유"]}
        rows={done.map((r) => [fmtKST(r.createdAt), r.payment.order.user.name, r.payment.order.product.title, won(r.amount), won(r.penalty), RULE_LABEL[r.rule as RefundRule] ?? r.rule, r.reason])}
      />
    </div>
  );
}
