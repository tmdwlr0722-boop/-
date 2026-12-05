import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { resolveBookingAction } from "@/app/actions/admin";
import { Badge, Button, Flash, PageTitle, Table } from "@/components/ui";
import { AdminTabs } from "@/components/admin-tabs";
import { BOOKING_STATUS, CONSUMED_STATUSES } from "@/lib/constants";
import { DAY, fmtKST } from "@/lib/time";

const FILTERS: Record<string, string> = { all: "전체(±14일)", disputed: "이의제기", consumed: "차감 건(당일취소·노쇼)", upcoming: "예정" };

export default async function AdminBookings({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await requireUser("admin", "/admin/bookings");
  const f = sp.f && sp.f in FILTERS ? sp.f : "all";
  const now = new Date();
  const where =
    f === "disputed" ? { disputed: true }
    : f === "consumed" ? { status: { in: ["NO_SHOW", "LATE_CANCELLED"] }, settlementItem: null }
    : f === "upcoming" ? { status: "CONFIRMED", slot: { startAt: { gt: now } } }
    : { status: { notIn: ["HELD", "EXPIRED"] }, slot: { startAt: { gt: new Date(now.getTime() - 14 * DAY), lt: new Date(now.getTime() + 14 * DAY) } } };
  const bookings = await db.booking.findMany({
    where,
    include: { slot: { include: { coach: { include: { user: { select: { name: true } } } } } }, student: true, settlementItem: true, pass: { include: { order: { include: { user: { select: { name: true } }, product: true } } } } },
    orderBy: { slot: { startAt: "desc" } },
    take: 200,
  });

  return (
    <div>
      <PageTitle>관리자</PageTitle>
      <AdminTabs current="/admin/bookings" />
      <Flash sp={sp} />
      <div className="mb-3 flex flex-wrap gap-2">
        {Object.entries(FILTERS).map(([k, v]) => (
          <Link key={k} href={`/admin/bookings?f=${k}`} className={`rounded-full border px-3 py-1 text-sm ${f === k ? "border-brand-600 bg-brand-50 text-brand-700" : "border-slate-300 bg-white"}`}>{v}</Link>
        ))}
      </div>
      <Table
        head={["일시", "코치", "수강자 / 보호자", "상품", "상태", "처리"]}
        rows={bookings.map((b) => {
          const consumed = (CONSUMED_STATUSES as readonly string[]).includes(b.status) && !b.settlementItem;
          return [
            <span key="t" className="whitespace-nowrap">{fmtKST(b.slot.startAt)}</span>,
            b.slot.coach.user.name,
            `${b.student.name} / ${b.pass?.order.user.name ?? "-"}`,
            b.pass?.order.product.title ?? "-",
            <span key="s" className="flex flex-wrap gap-1"><Badge>{BOOKING_STATUS[b.status]}</Badge>{b.disputed && <Badge tone="red">이의제기</Badge>}</span>,
            consumed || b.disputed ? (
              <form key="f" action={resolveBookingAction} className="flex gap-1">
                <input type="hidden" name="bookingId" value={b.id} />
                {consumed && <Button name="action" value="WAIVE" variant="secondary" className="!px-2 !py-1 text-xs" title="기상·질병 등: 회차 복원, 정산 제외">차감 면제</Button>}
                {b.disputed && <Button name="action" value="UPHOLD" className="!px-2 !py-1 text-xs" title="코치 처리가 맞음">정상 확정</Button>}
              </form>
            ) : null,
          ];
        })}
      />
    </div>
  );
}
