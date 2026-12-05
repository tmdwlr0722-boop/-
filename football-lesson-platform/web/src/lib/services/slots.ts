import { db } from "../db";
import { generateSlots } from "../policy/slots";

export const SLOT_HORIZON_DAYS = 28;

/** 코치 규칙으로 앞으로 28일 슬롯을 맞춘다. 예약이 있는 슬롯은 건드리지 않는다. */
export async function syncCoachSlots(coachId: string, now = new Date()) {
  const rules = await db.availabilityRule.findMany({ where: { coachId } });
  const specs = generateSlots(rules, now, SLOT_HORIZON_DAYS);
  const wanted = new Set(specs.map((s) => s.startAt.getTime()));

  // 규칙에서 빠진 미래 빈 슬롯 삭제
  const future = await db.timeSlot.findMany({ where: { coachId, startAt: { gt: now } }, include: { _count: { select: { bookings: true } } } });
  const removable = future.filter((s) => !wanted.has(s.startAt.getTime()) && s._count.bookings === 0).map((s) => s.id);
  if (removable.length) await db.timeSlot.deleteMany({ where: { id: { in: removable } } });

  const existing = new Map(future.map((s) => [s.startAt.getTime(), s]));
  for (const s of specs) {
    const ex = existing.get(s.startAt.getTime());
    if (!ex) {
      await db.timeSlot.create({ data: { coachId, ...s } });
    } else if (ex.bookedCount === 0 && (ex.capacity !== s.capacity || ex.location !== s.location || ex.endAt.getTime() !== s.endAt.getTime())) {
      await db.timeSlot.update({ where: { id: ex.id }, data: { capacity: s.capacity, location: s.location, endAt: s.endAt } });
    }
  }
}

export async function syncAllSlots(now = new Date()) {
  const coaches = await db.coachProfile.findMany({ where: { status: "APPROVED" }, select: { id: true } });
  for (const c of coaches) await syncCoachSlots(c.id, now);
  return coaches.length;
}
