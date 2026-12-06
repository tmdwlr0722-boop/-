import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { adminReplyTicketAction } from "@/app/actions/admin";
import { Badge, Button, Card, Empty, Flash, PageTitle, Textarea } from "@/components/ui";
import { AdminTabs } from "@/components/admin-tabs";
import { TicketThread } from "@/components/ticket-thread";
import { TICKET_CATEGORIES } from "@/lib/constants";
import { fmtKST } from "@/lib/time";

const STATUS: Record<string, [string, "amber" | "green" | "slate"]> = { OPEN: ["미답변", "amber"], ANSWERED: ["답변 완료", "green"], CLOSED: ["종결", "slate"] };

export default async function AdminTickets({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const a = await requireUser("admin", "/admin/tickets");
  const showClosed = sp.closed === "1";
  const tickets = await db.ticket.findMany({
    where: showClosed ? {} : { status: { not: "CLOSED" } },
    include: { user: { select: { name: true, phone: true, roles: true } }, messages: { include: { author: { select: { name: true, email: true } } }, orderBy: { createdAt: "asc" } } },
    orderBy: [{ status: "desc" }, { createdAt: "asc" }],
    take: 100,
  });
  const order = ["OPEN", "ANSWERED", "CLOSED"];
  tickets.sort((x, y) => order.indexOf(x.status) - order.indexOf(y.status));

  return (
    <div>
      <PageTitle>관리자</PageTitle>
      <AdminTabs current="/admin/tickets" />
      <Flash sp={sp} />
      <div className="mb-3 text-sm"><Link href={showClosed ? "/admin/tickets" : "/admin/tickets?closed=1"} className="text-brand-600">{showClosed ? "진행 중만 보기" : "종결 포함 전체 보기"}</Link></div>
      {tickets.length === 0 && <Empty>처리할 문의가 없습니다.</Empty>}
      <div className="space-y-2">
        {tickets.map((t) => (
          <Card key={t.id}>
            <details open={sp.open === t.id || t.status === "OPEN"}>
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
                <span><Badge>{TICKET_CATEGORIES[t.category]}</Badge> <span className="ml-1 font-semibold">{t.title}</span></span>
                <span className="flex items-center gap-2 text-xs text-slate-400">
                  {t.user.name}{t.user.roles.includes("coach") ? "(코치)" : ""} · {t.user.phone} · {fmtKST(t.createdAt)}
                  <Badge tone={STATUS[t.status][1]}>{STATUS[t.status][0]}</Badge>
                </span>
              </summary>
              <TicketThread messages={t.messages} myId={a.id} />
              {t.category === "REFUND" && <Link href="/admin/refunds" className="mt-2 inline-block text-sm text-brand-600">환불 처리 화면으로 →</Link>}
              {t.category === "DISPUTE" && <Link href="/admin/bookings?f=disputed" className="mt-2 inline-block text-sm text-brand-600">이의제기 처리 화면으로 →</Link>}
              <form action={adminReplyTicketAction} className="mt-3 space-y-2">
                <input type="hidden" name="ticketId" value={t.id} />
                <Textarea name="body" rows={3} placeholder="답변 (카카오 알림으로 안내됩니다)" />
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="close" />종결 처리</label>
                  <Button>저장</Button>
                </div>
              </form>
            </details>
          </Card>
        ))}
      </div>
    </div>
  );
}
