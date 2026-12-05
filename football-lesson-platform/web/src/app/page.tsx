import Link from "next/link";
import { listCoaches } from "@/lib/queries";
import { CoachCard } from "@/components/coach-card";
import { LinkButton, Empty } from "@/components/ui";
import { REGIONS } from "@/lib/constants";

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const coaches = (await listCoaches()).slice(0, 4);
  return (
    <div className="space-y-10">
      {sp.denied && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">접근 권한이 없는 페이지입니다.</p>}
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
        {[
          ["경력 검증", "선수 등록 이력·소속팀 증빙을 운영팀이 직접 확인합니다."],
          ["안심 결제", "레슨이 끝난 뒤 코치에게 정산되고, 환불 규정은 법정 기준을 따릅니다."],
          ["레슨 리포트", "매 레슨 후 코치 피드백을 받아보세요. 학부모님께도 전달됩니다."],
        ].map(([t, d]) => (
          <div key={t} className="rounded-2xl bg-white p-5 shadow-sm">
            <h3 className="font-bold">{t}</h3>
            <p className="mt-1 text-sm text-slate-500">{d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
