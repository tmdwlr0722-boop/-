import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { createTicketAction, replyTicketAction } from "@/app/actions/member";
import { Badge, Button, Card, Field, Flash, Input, PageTitle, Select, Textarea } from "@/components/ui";
import { MyTabs } from "@/components/my-tabs";
import { TicketThread } from "@/components/ticket-thread";
import { TICKET_CATEGORIES } from "@/lib/constants";
import { fmtKST } from "@/lib/time";

export const TICKET_STATUS: Record<string, [string, "amber" | "green" | "slate"]> = { OPEN: ["접수", "amber"], ANSWERED: ["답변 완료", "green"], CLOSED: ["종결", "slate"] };

export default async function Inquiries({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const u = await requireUser(undefined, "/my/inquiries");
  const tickets = await db.ticket.findMany({
    where: { userId: u.id },
    include: { messages: { include: { author: { select: { name: true, email: true } } }, orderBy: { createdAt: "asc" } } },
    orderBy: { createdAt: "desc" },
  });
  return (
    <div>
      <PageTitle>내 레슨</PageTitle>
      <MyTabs current="/my/inquiries" />
      <Flash sp={sp} />
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-2">
          {tickets.map((t) => (
            <Card key={t.id}>
              <details open={sp.open === t.id}>
                <summary className="flex cursor-pointer items-center justify-between gap-2">
                  <span><Badge>{TICKET_CATEGORIES[t.category]}</Badge> <span className="ml-1 font-semibold">{t.title}</span></span>
                  <span className="flex items-center gap-2 text-xs text-slate-400">{fmtKST(t.createdAt)} <Badge tone={TICKET_STATUS[t.status][1]}>{TICKET_STATUS[t.status][0]}</Badge></span>
                </summary>
                <TicketThread messages={t.messages} myId={u.id} />
                {t.status !== "CLOSED" && (
                  <form action={replyTicketAction} className="mt-2 flex gap-2">
                    <input type="hidden" name="ticketId" value={t.id} />
                    <Input name="body" placeholder="추가 문의" required />
                    <Button variant="secondary">보내기</Button>
                  </form>
                )}
              </details>
            </Card>
          ))}
          {tickets.length === 0 && <p className="text-sm text-slate-400">문의 내역이 없습니다.</p>}
        </div>
        <Card>
          <h2 className="mb-3 font-bold">새 문의</h2>
          <form action={createTicketAction} className="space-y-3">
            <Field label="유형">
              <Select name="category" defaultValue="BOOKING">
                {Object.entries(TICKET_CATEGORIES).filter(([k]) => k !== "DISPUTE").map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </Field>
            <Field label="제목"><Input name="title" required maxLength={100} /></Field>
            <Field label="내용"><Textarea name="body" required /></Field>
            <Button className="w-full">문의하기</Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
