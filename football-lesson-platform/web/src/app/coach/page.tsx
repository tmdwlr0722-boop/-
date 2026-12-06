import { db } from "@/lib/db";
import { requireCoach } from "@/lib/coach-page";
import { markBookingAction } from "@/app/actions/coach";
import { Badge, Button, Card, Empty, Flash, Input, PageTitle } from "@/components/ui";
import { CoachTabs } from "@/components/coach-tabs";
import { BOOKING_STATUS, CONSUMED_STATUSES, DISPUTE_WINDOW_HOURS } from "@/lib/constants";
import { feeOf } from "@/lib/policy/settlement";
import { DAY, dayKeyKST, fmtKST, HOUR, kstParts, kstToUtc, won } from "@/lib/time";

export default async function CoachHome({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { u, coach } = await requireCoach("/coach");
  const now = new Date();
  const k = kstParts(now);
  const monthStart = kstToUtc(k.year, k.month, 1, "00:00");
  const inc = { slot: true, student: true, pass: { include: { order: { include: { product: true, user: { select: { name: true, phone: true } } } } } } } as const;

  const [upcoming, toCheck, recent, monthDone] = await Promise.all([
    db.booking.findMany({ where: { slot: { coachId: coach.id, startAt: { gt: now, lt: new Date(now.getTime() + 14 * DAY) } }, status: "CONFIRMED" }, include: inc, orderBy: { slot: { startAt: "asc" } } }),
    db.booking.findMany({ where: { slot: { coachId: coach.id, startAt: { lte: now } }, status: "CONFIRMED" }, include: inc, orderBy: { slot: { startAt: "asc" } } }),
    db.booking.findMany({
      where: { slot: { coachId: coach.id, endAt: { gt: new Date(now.getTime() - DISPUTE_WINDOW_HOURS * HOUR), lte: now } }, status: { in: ["COMPLETED", "NO_SHOW"] }, settlementItem: null },
      include: inc, orderBy: { slot: { startAt: "desc" } },
    }),
    db.booking.findMany({ where: { slot: { coachId: coach.id, startAt: { gte: monthStart, lte: now } }, status: { in: [...CONSUMED_STATUSES] } }, include: { pass: { include: { order: true } } } }),
  ]);
  const monthGross = monthDone.reduce((s, b) => s + (b.pass?.order.unitPrice ?? 0), 0);
  const monthNet = monthDone.reduce((s, b) => s + (b.pass ? b.pass.order.unitPrice - feeOf(b.pass.order.unitPrice, b.pass.order.feeRate) : 0), 0);
  const todayKey = dayKeyKST(now);
  const todayCount = upcoming.filter((b) => dayKeyKST(b.slot.startAt) === todayKey).length;

  const who = (b: (typeof upcoming)[number]) => `${b.student.name}(${b.student.birthYear}) · 보호자 ${b.pass?.order.user.name}`;

  return (
    <div>
      <PageTitle sub={`${u.name} 코치님, 레슨만 하세요. 나머지는 킥업이 챙깁니다.`}>코치센터</PageTitle>
      <CoachTabs current="/coach" status={coach.status} />
      <Flash sp={sp} />

      <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ["오늘 레슨", `${todayCount}건`],
          ["2주 내 예약", `${upcoming.length}건`],
          [`${k.month}월 레슨 매출`, won(monthGross)],
          [`${k.month}월 예상 정산(세전)`, won(monthNet)],
        ].map(([l, v]) => (
          <Card key={l} className="!p-4">
            <div className="text-xs text-slate-500">{l}</div>
            <div className="mt-1 text-lg font-black">{v}</div>
          </Card>
        ))}
      </div>
      {coach.penaltyCount > 0 && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">24시간 이내 취소·노쇼 경고 {coach.penaltyCount}회 (3회 누적 시 노출 중지)</p>}

      <h2 className="mb-2 font-bold">출석 체크가 필요한 레슨</h2>
      {toCheck.length === 0 ? <Empty>모두 처리했습니다.</Empty> : (
        <div className="space-y-2">
          {toCheck.map((b) => (
            <Card key={b.id}>
              <div className="font-semibold">{fmtKST(b.slot.startAt)} · {b.pass?.order.product.title}</div>
              <div className="text-sm text-slate-500">{who(b)}</div>
              {b.student.notes && <div className="mt-1 text-xs text-slate-400">메모: {b.student.notes}</div>}
              <form action={markBookingAction} className="mt-3 space-y-2">
                <input type="hidden" name="bookingId" value={b.id} />
                <Input name="feedback" placeholder="오늘 레슨 피드백 (학부모님께 전달됩니다)" maxLength={1000} />
                <div className="flex gap-2">
                  <Button name="result" value="ATTENDED">출석 완료</Button>
                  <Button name="result" value="NO_SHOW" variant="danger">노쇼</Button>
                </div>
              </form>
            </Card>
          ))}
        </div>
      )}

      <h2 className="mb-2 mt-8 font-bold">다가오는 레슨 (2주)</h2>
      {upcoming.length === 0 ? <Empty>예정된 레슨이 없습니다. 일정 탭에서 가능 시간을 열어두세요.</Empty> : (
        <div className="space-y-2">
          {upcoming.map((b) => (
            <Card key={b.id} className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-semibold">{fmtKST(b.slot.startAt)} · {b.slot.location}</div>
                <div className="text-sm text-slate-500">{b.pass?.order.product.title} · {who(b)}</div>
              </div>
              <details className="text-sm">
                <summary className="cursor-pointer text-slate-400">코치 사정 취소</summary>
                <form action={markBookingAction} className="mt-2">
                  <input type="hidden" name="bookingId" value={b.id} />
                  <p className="mb-2 max-w-60 text-xs text-slate-500">수강생 회차가 복원됩니다. 24시간 이내 취소는 경고 1회가 쌓입니다.</p>
                  <Button name="result" value="COACH_CANCEL" variant="danger">레슨 취소</Button>
                </form>
              </details>
            </Card>
          ))}
        </div>
      )}

      <h2 className="mb-2 mt-8 font-bold">최근 처리한 레슨 <span className="text-xs font-normal text-slate-400">(48시간 내 수정 가능)</span></h2>
      <div className="space-y-2">
        {recent.map((b) => (
          <Card key={b.id}>
            <div className="flex items-center justify-between">
              <span className="font-semibold">{fmtKST(b.slot.startAt)} · {b.student.name}</span>
              <span className="flex gap-1"><Badge tone={b.status === "COMPLETED" ? "green" : "amber"}>{BOOKING_STATUS[b.status]}</Badge>{b.disputed && <Badge tone="red">이의제기</Badge>}</span>
            </div>
            <form action={markBookingAction} className="mt-2 flex gap-2">
              <input type="hidden" name="bookingId" value={b.id} />
              <input type="hidden" name="result" value={b.status === "COMPLETED" ? "ATTENDED" : "NO_SHOW"} />
              <Input name="feedback" defaultValue={b.feedback ?? ""} placeholder="피드백" />
              <Button variant="secondary">저장</Button>
            </form>
          </Card>
        ))}
        {recent.length === 0 && <Empty>최근 처리한 레슨이 없습니다.</Empty>}
      </div>
    </div>
  );
}
