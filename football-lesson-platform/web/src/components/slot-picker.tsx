import { dayKeyKST, fmtKST } from "@/lib/time";

type Slot = { id: string; startAt: Date; capacity: number; bookedCount: number; location: string };

/** 날짜별로 묶은 라디오 버튼 시간 선택 (JS 없이 동작) */
export function SlotPicker({ slots }: { slots: Slot[] }) {
  const byDay = new Map<string, Slot[]>();
  for (const s of slots) byDay.set(dayKeyKST(s.startAt), [...(byDay.get(dayKeyKST(s.startAt)) ?? []), s]);
  if (!slots.length) return <p className="text-sm text-slate-400">예약 가능한 시간이 없습니다. 코치에게 문의하시거나 나중에 다시 확인해 주세요.</p>;
  return (
    <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
      {[...byDay.values()].map((list) => (
        <div key={list[0].id}>
          <div className="mb-1 text-xs font-semibold text-slate-500">{fmtKST(list[0].startAt).split(" ")[0]}</div>
          <div className="flex flex-wrap gap-1.5">
            {list.map((s) => (
              <label key={s.id} className="cursor-pointer">
                <input type="radio" name="slotId" value={s.id} className="peer sr-only" required />
                <span className="block rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm peer-checked:border-brand-600 peer-checked:bg-brand-600 peer-checked:text-white">
                  {fmtKST(s.startAt).split(" ")[1]}
                  {s.capacity > 1 && <span className="ml-1 text-xs opacity-75">({s.capacity - s.bookedCount}자리)</span>}
                </span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
