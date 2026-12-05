import { db } from "./db";

export async function listCoaches(f: { region?: string; age?: string; level?: string } = {}) {
  const coaches = await db.coachProfile.findMany({
    where: {
      status: "APPROVED",
      ...(f.level ? { topLevel: f.level } : {}),
      ...(f.region ? { regions: { contains: f.region } } : {}),
      ...(f.age ? { ageGroups: { contains: f.age } } : {}),
      products: { some: { active: true } },
    },
    include: {
      user: { select: { name: true } },
      careers: { orderBy: { startYear: "desc" } },
      products: { where: { active: true }, orderBy: { price: "asc" } },
    },
    orderBy: { approvedAt: "asc" },
  });
  return coaches;
}

/** 슬롯을 예약 가능 여부와 함께 */
export async function openSlots(coachId: string, opts: { group?: boolean; days?: number } = {}) {
  const now = new Date();
  const slots = await db.timeSlot.findMany({
    where: {
      coachId,
      blocked: false,
      startAt: { gt: now, lt: new Date(now.getTime() + (opts.days ?? 28) * 86400000) },
      ...(opts.group === undefined ? {} : opts.group ? { capacity: { gt: 1 } } : { capacity: 1 }),
    },
    orderBy: { startAt: "asc" },
  });
  return slots.filter((s) => s.bookedCount < s.capacity);
}
