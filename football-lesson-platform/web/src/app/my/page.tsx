import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { cancelBookingAction, disputeAction } from "@/app/actions/member";
import { Badge, Button, Card, Empty, Flash, Input, PageTitle } from "@/components/ui";
import { MyTabs } from "@/components/my-tabs";
import { BOOKING_STATUS } from "@/lib/constants";
import { fmtDateKST, fmtKST, HOUR } from "@/lib/time";
import { FREE_CANCEL_HOURS } from "@/lib/policy/refund";

export default async function MyPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const u = await requireUser(undefined, "/my");
  const now = new Date();
  const [bookings, passes] = await Promise.all([
    db.booking.findMany({
      where: { pass: { order: { userId: u.id } }, status: { notIn: ["HELD", "EXPIRED"] } },
      include: { slot: true, student: true, pass: { include: { order: { include: { product: { include: { coach: { include: { user: { select: { name: true } } } } } } } } } } },
      orderBy: { slot: { startAt: "desc" } },
      take: 50,
    }),
    db.pass.findMany({ where: { order: { userId: u.id } }, include: { student: true, order: { include: { product: true } } }, orderBy: { createdAt: "desc" } }),
  ]);
  const upcoming = bookings.filter((b) => b.status === "CONFIRMED" && b.slot.startAt > now).reverse();
  const past = bookings.filter((b) => !upcoming.includes(b));

  return (
    <div>
      <PageTitle>내 레슨</PageTitle>
      <MyTabs current="/my" />
      <Flash sp={sp} />

      <h2 className="mb-2 font-bold">다가오는 레슨</h2>
      {upcoming.length === 0 ? <Empty>예정된 레슨이 없습니다. <Link href="/coaches" className="text-brand-600">코치 찾기</Link></Empty> : (
        <div className="space-y-2">
          {upcoming.map((b) => {
            const free = b.slot.startAt.getTime() - now.getTime() >= FREE_CANCEL_HOURS * HOUR;
            return (
              <Card key={b.id} className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold">{fmtKST(b.slot.startAt)} · {b.pass?.order.product.coach.user.name} 코치</div>
                  <div className="text-sm text-slate-500">{b.student.name} · {b.slot.location}</div>
                </div>
                <form action={cancelBookingAction}>
                  <input type="hidden" name="bookingId" value={b.id} />
                  <Button variant={free ? "secondary" : "danger"} title={free ? "무료 취소" : "24시간 이내 — 1회 차감"}>
                    {free ? "취소" : "취소 (1회 차감)"}
                  </Button>
                </form>
              </Card>
            );
          })}
        </div>
      )}

      <h2 className="mb-2 mt-8 font-bold">수강권</h2>
      {passes.length === 0 ? <Empty>보유한 수강권이 없습니다.</Empty> : (
        <div className="grid gap-2 sm:grid-cols-2">
          {passes.map((p) => (
            <Link key={p.id} href={`/my/passes/${p.id}`}>
              <Card className="hover:border-brand-500">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{p.order.product.title}</span>
                  {p.status === "ACTIVE" ? <Badge tone="green">잔여 {p.remaining}/{p.total}</Badge> : <Badge>{p.status === "REFUNDED" ? "환불됨" : "만료"}</Badge>}
                </div>
                <div className="mt-1 text-xs text-slate-500">{p.student.name} · {fmtDateKST(p.expiresAt)}까지</div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <h2 className="mb-2 mt-8 font-bold">지난 레슨 · 취소 내역</h2>
      <div className="space-y-2">
        {past.map((b) => {
          const canDispute = ["COMPLETED", "NO_SHOW", "LATE_CANCELLED"].includes(b.status) && !b.disputed && now.getTime() - b.slot.endAt.getTime() < 48 * HOUR;
          return (
            <Card key={b.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold">{fmtKST(b.slot.startAt)}</span>
                  <span className="ml-2 text-sm text-slate-500">{b.pass?.order.product.coach.user.name} 코치 · {b.student.name}</span>
                </div>
                <div className="flex gap-1">
                  <Badge tone={b.status === "COMPLETED" ? "green" : b.status.includes("CANCEL") ? "slate" : "amber"}>{BOOKING_STATUS[b.status]}</Badge>
                  {b.disputed && <Badge tone="red">이의제기 중</Badge>}
                </div>
              </div>
              {b.feedback && <p className="mt-2 rounded-lg bg-brand-50 p-2 text-sm"><b>코치 피드백</b> · {b.feedback}</p>}
              {canDispute && (
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer text-slate-500">레슨 처리에 이의가 있나요? (48시간 이내)</summary>
                  <form action={disputeAction} className="mt-2 flex gap-2">
                    <input type="hidden" name="bookingId" value={b.id} />
                    <Input name="reason" placeholder="예: 레슨에 참석했는데 노쇼로 처리됨" required />
                    <Button variant="secondary">이의제기</Button>
                  </form>
                </details>
              )}
            </Card>
          );
        })}
        {past.length === 0 && <Empty>내역이 없습니다.</Empty>}
      </div>
    </div>
  );
}
