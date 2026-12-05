import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { runMaintenanceAction } from "@/app/actions/admin";
import { Button, Card, Flash, PageTitle, Table } from "@/components/ui";
import { AdminTabs } from "@/components/admin-tabs";
import { feeOf } from "@/lib/policy/settlement";
import { dayKeyKST, kstParts, kstToUtc, won } from "@/lib/time";

export default async function AdminHome({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await requireUser("admin", "/admin");
  const now = new Date();
  const k = kstParts(now);
  const monthStart = kstToUtc(k.year, k.month, 1, "00:00");
  const dayStart = kstToUtc(k.year, k.month, k.day, "00:00");
  const dayEnd = new Date(dayStart.getTime() + 86400000);

  const [pendingCoaches, openTickets, refundReqs, disputes, todayLessons, monthOrders, monthRefunds, members, utm] = await Promise.all([
    db.coachProfile.count({ where: { status: "PENDING" } }),
    db.ticket.count({ where: { status: "OPEN" } }),
    db.ticket.count({ where: { category: "REFUND", status: { not: "CLOSED" } } }),
    db.booking.count({ where: { disputed: true } }),
    db.booking.count({ where: { status: { in: ["CONFIRMED", "COMPLETED", "NO_SHOW"] }, slot: { startAt: { gte: dayStart, lt: dayEnd } } } }),
    db.order.findMany({ where: { paidAt: { gte: monthStart } }, select: { amount: true, feeRate: true, userId: true } }),
    db.refund.aggregate({ where: { createdAt: { gte: monthStart } }, _sum: { amount: true } }),
    db.user.count(),
    db.order.groupBy({ by: ["utmSource"], where: { paidAt: { not: null } }, _count: true, _sum: { amount: true } }),
  ]);
  const gmv = monthOrders.reduce((s, o) => s + o.amount, 0);
  const fee = monthOrders.reduce((s, o) => s + feeOf(o.amount, o.feeRate), 0);
  const todo: [string, number, string][] = [
    ["승인 대기 코치", pendingCoaches, "/admin/coaches"],
    ["미답변 문의", openTickets, "/admin/tickets"],
    ["환불 신청", refundReqs, "/admin/refunds"],
    ["이의제기", disputes, "/admin/bookings"],
  ];

  return (
    <div>
      <PageTitle sub={`${dayKeyKST(now)} 기준`}>관리자</PageTitle>
      <AdminTabs current="/admin" />
      <Flash sp={sp} />
      <h2 className="mb-2 font-bold">처리할 일</h2>
      <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {todo.map(([l, n, href]) => (
          <Link key={l} href={href}>
            <Card className={`!p-4 hover:border-brand-500 ${n > 0 ? "border-amber-300 bg-amber-50" : ""}`}>
              <div className="text-xs text-slate-500">{l}</div>
              <div className="mt-1 text-2xl font-black">{n}</div>
            </Card>
          </Link>
        ))}
      </div>
      <h2 className="mb-2 font-bold">{k.month}월 현황</h2>
      <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ["결제액(GMV)", won(gmv)],
          ["수수료 매출", won(fee)],
          ["환불액", won(monthRefunds._sum.amount ?? 0)],
          ["오늘 레슨 / 전체 회원", `${todayLessons}건 / ${members}명`],
        ].map(([l, v]) => (
          <Card key={l} className="!p-4">
            <div className="text-xs text-slate-500">{l}</div>
            <div className="mt-1 text-lg font-black">{v}</div>
          </Card>
        ))}
      </div>
      <h2 className="mb-2 font-bold">유입 경로별 결제 (광고 성과)</h2>
      <Table head={["utm_source", "결제 건수", "결제액"]} rows={utm.map((u) => [u.utmSource ?? "직접 유입", `${u._count}건`, won(u._sum.amount ?? 0)])} />
      <form action={runMaintenanceAction} className="mt-6">
        <Button variant="secondary">결제 대기 만료 건 정리</Button>
      </form>
    </div>
  );
}
