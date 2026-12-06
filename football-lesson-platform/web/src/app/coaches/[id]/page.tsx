import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { openSlots } from "@/lib/queries";
import { Badge, Card, LinkButton } from "@/components/ui";
import { AGE_GROUPS, LEVELS, PRODUCT_KINDS } from "@/lib/constants";
import { dayKeyKST, fmtKST, won } from "@/lib/time";
import { getVariant, trackAb } from "@/lib/ab";
import { getCurrentUser } from "@/lib/auth";
import { careerYears, positionCode } from "@/components/coach-card";

export default async function CoachDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await db.coachProfile.findFirst({
    where: { id, status: "APPROVED" },
    include: { user: { select: { name: true } }, careers: { orderBy: { startYear: "desc" } }, products: { where: { active: true }, orderBy: { price: "asc" } } },
  });
  if (!c) notFound();
  const [variant, user] = await Promise.all([getVariant(), getCurrentUser()]);
  await trackAb("EXPOSURE", user?.id);
  await trackAb("VIEW_COACH", user?.id);
  const B = variant === "B";
  const slots = await openSlots(c.id, { days: 14 });
  const byDay = new Map<string, typeof slots>();
  for (const s of slots) byDay.set(dayKeyKST(s.startAt), [...(byDay.get(dayKeyKST(s.startAt)) ?? []), s]);

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <div className="space-y-5">
        {B ? (
          <div className="overflow-hidden rounded-3xl bg-white ring-1 ring-slate-200">
            <div className="pitch-lines relative bg-ink px-6 py-7 text-white">
              <div className="absolute right-5 top-3 font-display text-7xl font-extrabold italic leading-none text-white/15">{positionCode(c.position)}</div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-volt">{LEVELS[c.topLevel]} · {c.position}</div>
              <h1 className="mt-1 text-3xl text-white">{c.user.name} <span className="text-white/50">코치</span></h1>
              <p className="mt-1 text-sm text-white/70">{c.headline}</p>
              <dl className="mt-5 flex gap-8">
                <div><dd className="font-display text-3xl font-extrabold italic leading-none">{careerYears(c.careers)}</dd><dt className="mt-1 text-[11px] text-white/60">선수 경력(년)</dt></div>
                <div><dd className="font-display text-3xl font-extrabold italic leading-none">{c.careers.filter((x) => x.verified).length}/{c.careers.length}</dd><dt className="mt-1 text-[11px] text-white/60">검증된 경력</dt></div>
                <div><dd className="font-display text-3xl font-extrabold italic leading-none">{slots.length}</dd><dt className="mt-1 text-[11px] text-white/60">2주 내 빈 시간</dt></div>
              </dl>
            </div>
            <div className="p-5">
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{c.intro}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                {c.regions.split(",").map((r) => <Badge key={r}>청주 {r}</Badge>)}
                {c.ageGroups.split(",").map((a) => <Badge key={a} tone="amber">{AGE_GROUPS[a]}</Badge>)}
              </div>
              {c.videoUrl && <a href={c.videoUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm font-semibold text-ink underline decoration-volt decoration-4 underline-offset-4">소개 영상 보기</a>}
            </div>
          </div>
        ) : (
          <Card>
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-100 text-2xl font-black text-brand-700">{c.user.name.slice(0, 1)}</div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-bold">{c.user.name} 코치</h1>
                  <Badge tone="green">{LEVELS[c.topLevel]}</Badge>
                </div>
                <p className="text-sm text-slate-600">{c.headline}</p>
              </div>
            </div>
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-700">{c.intro}</p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <Badge>{c.position}</Badge>
              {c.regions.split(",").map((r) => <Badge key={r}>청주 {r}</Badge>)}
              {c.ageGroups.split(",").map((a) => <Badge key={a} tone="amber">{AGE_GROUPS[a]}</Badge>)}
            </div>
            {c.videoUrl && <a href={c.videoUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm text-brand-600">소개 영상 보기 →</a>}
          </Card>
        )}

        <Card>
          <h2 className="mb-3 font-bold">선수 경력</h2>
          <ul className="space-y-2 text-sm">
            {c.careers.map((x) => (
              <li key={x.id} className="flex items-center justify-between">
                <span>{x.team} <span className="text-slate-400">({LEVELS[x.level]}, {x.startYear}–{x.endYear ?? "현재"})</span></span>
                {x.verified ? <Badge tone="blue">검증됨</Badge> : <Badge>검증 대기</Badge>}
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <h2 className="mb-3 font-bold">예약 가능 시간 (2주)</h2>
          {byDay.size === 0 && <p className="text-sm text-slate-400">현재 열린 시간이 없습니다.</p>}
          <div className="space-y-3">
            {[...byDay.entries()].map(([day, list]) => (
              <div key={day}>
                <div className="mb-1 text-xs font-semibold text-slate-500">{fmtKST(list[0].startAt).split(" ")[0]}</div>
                <div className="flex flex-wrap gap-1.5">
                  {list.map((s) => (
                    <span key={s.id} className="rounded-lg bg-slate-100 px-2 py-1 text-xs">
                      {fmtKST(s.startAt).split(" ")[1]}{s.capacity > 1 && ` · 소그룹 ${s.capacity - s.bookedCount}자리`}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="space-y-3 lg:sticky lg:top-20 lg:self-start">
        {c.products.map((p) => (
          <Card key={p.id}>
            <div className="flex items-center justify-between">
              <Badge tone={p.kind === "GROUP" ? "amber" : "green"}>{PRODUCT_KINDS[p.kind]}</Badge>
              <span className="text-xs text-slate-400">{p.durationMin}분 · {p.sessionsCount}회 · {p.validDays}일 내 사용</span>
            </div>
            <h3 className="mt-2 font-bold">{p.title}</h3>
            <p className="text-xs text-slate-400">{p.location}</p>
            <div className="mt-2 flex items-end justify-between">
              <div>
                <div className="text-lg font-black">{won(p.price)}</div>
                {p.sessionsCount > 1 && <div className="text-xs text-slate-400">회당 {won(Math.floor(p.price / p.sessionsCount))}</div>}
              </div>
              <LinkButton href={`/book/${p.id}`}>예약하기</LinkButton>
            </div>
          </Card>
        ))}
        <p className="px-1 text-xs text-slate-400">결제 후 7일 이내 미사용 시 전액 환불 · 레슨 24시간 전까지 무료 취소</p>
      </div>
    </div>
  );
}
