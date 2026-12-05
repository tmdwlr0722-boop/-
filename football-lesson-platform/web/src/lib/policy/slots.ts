/** 반복 가능시간 규칙 → 실제 슬롯 생성 (KST 기준) */
import { DAY, kstParts, kstToUtc } from "../time";

export interface Rule {
  weekday: number;
  startTime: string;
  endTime: string;
  slotMin: number;
  capacity: number;
  location: string;
}

export interface SlotSpec {
  startAt: Date;
  endAt: Date;
  capacity: number;
  location: string;
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const toHHMM = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

export function generateSlots(rules: Rule[], now: Date, days: number): SlotSpec[] {
  const out: SlotSpec[] = [];
  for (let i = 0; i < days; i++) {
    const p = kstParts(new Date(now.getTime() + i * DAY));
    for (const r of rules.filter((r) => r.weekday === p.weekday)) {
      const end = toMin(r.endTime);
      for (let t = toMin(r.startTime); t + r.slotMin <= end; t += r.slotMin) {
        const startAt = kstToUtc(p.year, p.month, p.day, toHHMM(t));
        if (startAt <= now) continue;
        out.push({
          startAt,
          endAt: new Date(startAt.getTime() + r.slotMin * 60000),
          capacity: r.capacity,
          location: r.location,
        });
      }
    }
  }
  return out;
}
