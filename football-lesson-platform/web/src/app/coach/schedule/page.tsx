import { db } from "@/lib/db";
import { requireCoach } from "@/lib/coach-page";
import { addRuleAction, deleteRuleAction, toggleSlotBlockAction } from "@/app/actions/coach";
import { Button, Card, Field, Flash, Input, PageTitle, Select } from "@/components/ui";
import { CoachTabs } from "@/components/coach-tabs";
import { DAY, dayKeyKST, fmtKST, weekdayName } from "@/lib/time";

export default async function Schedule({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { coach } = await requireCoach("/coach/schedule");
  const now = new Date();
  const [rules, slots] = await Promise.all([
    db.availabilityRule.findMany({ where: { coachId: coach.id }, orderBy: [{ weekday: "asc" }, { startTime: "asc" }] }),
    db.timeSlot.findMany({ where: { coachId: coach.id, startAt: { gt: now, lt: new Date(now.getTime() + 14 * DAY) } }, orderBy: { startAt: "asc" } }),
  ]);
  const byDay = new Map<string, typeof slots>();
  for (const s of slots) byDay.set(dayKeyKST(s.startAt), [...(byDay.get(dayKeyKST(s.startAt)) ?? []), s]);

  return (
    <div>
      <PageTitle sub="반복 가능 시간을 등록하면 앞으로 4주 예약 시간이 자동으로 열립니다.">코치센터</PageTitle>
      <CoachTabs current="/coach/schedule" status={coach.status} />
      <Flash sp={sp} />
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Card>
            <h2 className="mb-3 font-bold">매주 반복 가능 시간</h2>
            {rules.length === 0 && <p className="text-sm text-slate-400">등록된 시간이 없습니다. 오른쪽에서 추가하세요.</p>}
            <ul className="divide-y divide-slate-100">
              {rules.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <span><b>{weekdayName(r.weekday)}요일</b> {r.startTime}–{r.endTime} · {r.slotMin}분 단위 · {r.capacity > 1 ? `소그룹 ${r.capacity}명` : "1:1"} · {r.location}</span>
                  <form action={deleteRuleAction}><input type="hidden" name="ruleId" value={r.id} /><Button variant="danger" className="!px-3 !py-1">삭제</Button></form>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <h2 className="mb-1 font-bold">앞으로 2주</h2>
            <p className="mb-3 text-xs text-slate-500">시간을 누르면 그 시간의 신규 예약을 막거나 다시 엽니다. 예약된 시간은 초록색입니다.</p>
            <div className="space-y-3">
              {[...byDay.values()].map((list) => (
                <div key={list[0].id}>
                  <div className="mb-1 text-xs font-semibold text-slate-500">{fmtKST(list[0].startAt).split(" ")[0]}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {list.map((s) => (
                      <form key={s.id} action={toggleSlotBlockAction}>
                        <input type="hidden" name="slotId" value={s.id} />
                        <button className={`rounded-lg border px-2.5 py-1 text-xs ${s.bookedCount > 0 ? "border-brand-600 bg-brand-600 text-white" : s.blocked ? "border-slate-200 bg-slate-100 text-slate-400 line-through" : "border-slate-300 bg-white"}`}>
                          {fmtKST(s.startAt).split(" ")[1]}{s.capacity > 1 && ` ${s.bookedCount}/${s.capacity}`}
                        </button>
                      </form>
                    ))}
                  </div>
                </div>
              ))}
              {byDay.size === 0 && <p className="text-sm text-slate-400">열린 시간이 없습니다.</p>}
            </div>
          </Card>
        </div>
        <Card className="lg:self-start">
          <h2 className="mb-3 font-bold">가능 시간 추가</h2>
          <form action={addRuleAction} className="space-y-3">
            <fieldset>
              <legend className="mb-1 text-sm font-medium text-slate-700">요일</legend>
              <div className="flex flex-wrap gap-1.5">
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <label key={d} className="cursor-pointer">
                    <input type="checkbox" name="weekday" value={d} className="peer sr-only" />
                    <span className="block rounded-lg border border-slate-300 px-3 py-1.5 text-sm peer-checked:border-brand-600 peer-checked:bg-brand-600 peer-checked:text-white">{weekdayName(d)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid grid-cols-2 gap-2">
              <Field label="시작"><Input name="startTime" type="time" defaultValue="18:00" step={1800} required /></Field>
              <Field label="종료"><Input name="endTime" type="time" defaultValue="21:00" step={1800} required /></Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="레슨 단위">
                <Select name="slotMin" defaultValue="60"><option value="50">50분</option><option value="60">60분</option><option value="90">90분</option><option value="120">120분</option></Select>
              </Field>
              <Field label="정원" hint="2명 이상이면 소그룹">
                <Input name="capacity" type="number" min={1} max={10} defaultValue={1} required />
              </Field>
            </div>
            <Field label="장소"><Input name="location" placeholder="예: 흥덕구 OO 인조잔디 구장" required /></Field>
            <Button className="w-full">추가</Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
