import Link from "next/link";
import { listCoaches } from "@/lib/queries";
import { CoachCard, careerYears } from "@/components/coach-card";
import { LinkButton, Empty } from "@/components/ui";
import { REGIONS } from "@/lib/constants";
import { getVariant, trackAb } from "@/lib/ab";
import { getCurrentUser } from "@/lib/auth";

const PILLARS = [
  ["경력 검증", "선수 등록 이력·소속팀 증빙을 운영팀이 직접 확인합니다."],
  ["안심 결제", "레슨이 끝난 뒤 코치에게 정산되고, 환불 규정은 법정 기준을 따릅니다."],
  ["레슨 리포트", "매 레슨 후 코치 피드백을 받아보세요. 학부모님께도 전달됩니다."],
] as const;

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [variant, user, all] = await Promise.all([getVariant(), getCurrentUser(), listCoaches()]);
  await trackAb("EXPOSURE", user?.id);
  const coaches = all.slice(0, 4);
  const denied = sp.denied && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">접근 권한이 없는 페이지입니다.</p>;

  if (variant === "B") {
    const pro = all.filter((c) => c.topLevel === "PRO").length;
    const totalYears = all.reduce((s, c) => s + careerYears(c.careers), 0);
    return (
      <div className="space-y-10">
        {denied}
        <section className="pitch-lines relative -mx-4 overflow-hidden bg-ink px-6 py-12 text-white sm:mx-0 sm:rounded-3xl sm:px-10 sm:py-14">
          <div className="absolute -right-10 top-0 hidden h-full w-40 -skew-x-12 bg-volt/90 sm:block" aria-hidden="true" />
          <div className="absolute inset-x-0 top-0 h-1.5 bg-volt sm:hidden" aria-hidden="true" />
          <div className="relative max-w-xl">
            <p className="font-display text-sm font-semibold uppercase tracking-[0.25em] text-volt">Cheongju · 1:1 Football Lesson</p>
            <h1 className="mt-3 break-keep text-[34px] font-extrabold leading-[1.15] sm:text-5xl">
              검증된 선수 출신에게,<br /><span className="text-volt">제대로.</span>
            </h1>
            <p className="mt-4 break-keep text-white/70">프로·대학 무대를 직접 뛴 코치만 엄선했습니다. 예약·결제·일정·리포트까지, 레슨 외의 모든 건 킥업이 맡습니다.</p>
            <div className="mt-7 flex flex-wrap gap-2">
              <Link href="/coaches" className="rounded-lg bg-volt px-5 py-3 font-bold text-ink hover:brightness-95">코치 라인업 보기 →</Link>
              <Link href="/become-coach" className="rounded-lg px-5 py-3 font-semibold text-white ring-1 ring-white/30 hover:bg-white/10">선수 출신 코치 지원</Link>
            </div>
          </div>
          <dl className="relative mt-10 grid max-w-xl grid-cols-3 gap-4 border-t border-white/15 pt-5">
            {[
              [String(all.length), "검증 코치"],
              [String(pro), "프로 출신"],
              [`${totalYears}`, "누적 선수 경력(년)"],
            ].map(([n, l]) => (
              <div key={l}>
                <dd className="font-display text-4xl font-extrabold italic leading-none">{n}</dd>
                <dt className="mt-1 text-xs text-white/60">{l}</dt>
              </div>
            ))}
          </dl>
        </section>

        <section>
          <h2 className="mb-3 text-lg">지역으로 찾기</h2>
          <div className="flex flex-wrap gap-2">
            {REGIONS.map((r) => (
              <Link key={r} href={`/coaches?region=${encodeURIComponent(r)}`} data-dim="region" data-val={r} className="rounded-lg bg-white px-4 py-2 text-sm font-semibold ring-1 ring-slate-300 hover:bg-ink hover:text-volt hover:ring-ink">
                {r}
              </Link>
            ))}
          </div>
        </section>

        <section>
          <div className="mb-3 flex items-end justify-between">
            <h2 className="text-lg">이번 주 라인업</h2>
            <Link href="/coaches" className="text-sm font-semibold text-ink underline decoration-volt decoration-4 underline-offset-4">전체 보기</Link>
          </div>
          {coaches.length ? (
            <div className="grid gap-4 sm:grid-cols-2">{coaches.map((c) => <CoachCard key={c.id} c={c} variant="B" />)}</div>
          ) : (
            <Empty>곧 청주 지역 코치가 공개됩니다.</Empty>
          )}
        </section>

        <section className="grid gap-3 sm:grid-cols-3">
          {PILLARS.map(([t, d], i) => (
            <div key={t} className="rounded-2xl bg-white p-5 ring-1 ring-slate-200">
              <div className="font-display text-3xl font-extrabold italic text-slate-300">0{i + 1}</div>
              <h3 className="mt-1 font-bold">{t}</h3>
              <p className="mt-1 text-sm text-slate-500">{d}</p>
            </div>
          ))}
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {denied}
      <section className="rounded-3xl bg-gradient-to-br from-brand-600 to-brand-700 px-6 py-10 text-white">
        <p className="text-sm font-semibold text-brand-100">청주 축구 개인레슨</p>
        <h1 className="mt-2 text-3xl font-black leading-tight sm:text-4xl">
          선수 출신 코치에게<br />제대로 배우는 1:1 레슨
        </h1>
        <p className="mt-3 text-brand-100">프로·대학 선수 출신, 경력 검증된 코치만. 예약부터 결제·일정까지 킥업이 챙깁니다.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <LinkButton href="/coaches" variant="secondary">코치 찾아보기</LinkButton>
          <LinkButton href="/become-coach" className="bg-white/15 hover:bg-white/25">선수 출신이신가요? 코치 지원</LinkButton>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">지역으로 찾기</h2>
        <div className="flex flex-wrap gap-2">
          {REGIONS.map((r) => (
            <Link key={r} href={`/coaches?region=${encodeURIComponent(r)}`} data-dim="region" data-val={r} className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm hover:border-brand-500">
              청주 {r}
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-lg font-bold">추천 코치</h2>
          <Link href="/coaches" className="text-sm text-brand-600">전체 보기 →</Link>
        </div>
        {coaches.length ? (
          <div className="grid gap-3 sm:grid-cols-2">{coaches.map((c) => <CoachCard key={c.id} c={c} />)}</div>
        ) : (
          <Empty>곧 청주 지역 코치가 공개됩니다.</Empty>
        )}
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        {PILLARS.map(([t, d]) => (
          <div key={t} className="rounded-2xl bg-white p-5 shadow-sm">
            <h3 className="font-bold">{t}</h3>
            <p className="mt-1 text-sm text-slate-500">{d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
