import Link from "next/link";
import { listCoaches } from "@/lib/queries";
import { CoachCard } from "@/components/coach-card";
import { Empty, PageTitle } from "@/components/ui";
import { AGE_GROUPS, LEVELS, REGIONS } from "@/lib/constants";

type SP = Promise<Record<string, string | undefined>>;

export default async function CoachesPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const f = {
    region: REGIONS.includes(sp.region as (typeof REGIONS)[number]) ? sp.region : undefined,
    age: sp.age && sp.age in AGE_GROUPS ? sp.age : undefined,
    level: sp.level && sp.level in LEVELS ? sp.level : undefined,
  };
  const coaches = await listCoaches(f);
  const href = (patch: Record<string, string | undefined>) => {
    const q = new URLSearchParams(Object.entries({ ...f, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `/coaches${q.size ? `?${q}` : ""}`;
  };
  const chip = (active: boolean) => `rounded-full border px-3 py-1 text-sm ${active ? "border-brand-600 bg-brand-50 text-brand-700" : "border-slate-300 bg-white"}`;

  return (
    <div>
      <PageTitle sub="청주 지역 선수 출신 코치">코치 찾기</PageTitle>
      <div className="mb-5 space-y-2">
        <div className="flex flex-wrap gap-2">
          <Link href={href({ region: undefined })} className={chip(!f.region)}>전체 지역</Link>
          {REGIONS.map((r) => <Link key={r} href={href({ region: r })} className={chip(f.region === r)}>{r}</Link>)}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={href({ age: undefined })} className={chip(!f.age)}>전 연령</Link>
          {Object.entries(AGE_GROUPS).map(([k, v]) => <Link key={k} href={href({ age: k })} className={chip(f.age === k)}>{v}</Link>)}
          <span className="mx-1 text-slate-300">|</span>
          <Link href={href({ level: undefined })} className={chip(!f.level)}>모든 경력</Link>
          {["PRO", "UNIV"].map((k) => <Link key={k} href={href({ level: k })} className={chip(f.level === k)}>{LEVELS[k]}</Link>)}
        </div>
      </div>
      {coaches.length ? <div className="grid gap-3 sm:grid-cols-2">{coaches.map((c) => <CoachCard key={c.id} c={c} />)}</div> : <Empty>조건에 맞는 코치가 없습니다.</Empty>}
    </div>
  );
}
