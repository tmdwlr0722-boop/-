import Link from "next/link";
import { Badge } from "./ui";
import { LEVELS } from "@/lib/constants";
import { won } from "@/lib/time";
import type { Variant } from "@/lib/ab";

type Coach = {
  id: string;
  headline: string;
  topLevel: string;
  position: string;
  regions: string;
  ageGroups: string;
  user: { name: string };
  careers: { team: string; verified: boolean; startYear: number; endYear: number | null }[];
  products: { price: number; sessionsCount: number }[];
};

/** 선수 경력 연수(첫 시즌~마지막 시즌) */
export function careerYears(careers: { startYear: number; endYear: number | null }[]) {
  if (!careers.length) return 0;
  const start = Math.min(...careers.map((c) => c.startYear));
  const end = Math.max(...careers.map((c) => c.endYear ?? new Date().getFullYear()));
  return Math.max(1, end - start + 1);
}

/** 포지션 → 2~3글자 코드 (FW/MF/DF/GK) */
export function positionCode(position: string) {
  const p = position.toUpperCase();
  for (const k of ["GK", "DF", "MF", "FW"]) if (p.includes(k)) return k;
  if (/공격|윙|스트라이커/.test(position)) return "FW";
  if (/미드|중앙/.test(position)) return "MF";
  if (/수비|센터백|풀백/.test(position)) return "DF";
  if (/골키퍼|키퍼/.test(position)) return "GK";
  return position.slice(0, 2).toUpperCase();
}

export function CoachCard({ c, variant = "A" }: { c: Coach; variant?: Variant }) {
  const minUnit = Math.min(...c.products.map((p) => Math.floor(p.price / p.sessionsCount)));
  const data = { "data-regions": c.regions, "data-ages": c.ageGroups, "data-level": c.topLevel };

  if (variant === "B") {
    const verified = c.careers.some((x) => x.verified);
    return (
      <Link href={`/coaches/${c.id}`} {...data} className="group block overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:ring-ink">
        <div className="pitch-lines relative flex items-end justify-between bg-ink px-5 pb-4 pt-5 text-white">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-volt">{c.topLevel === "PRO" ? "Ex-Pro" : c.topLevel === "UNIV" ? "Ex-Univ" : "Coach"}</div>
            <div className="mt-1 text-xl font-extrabold tracking-tight">{c.user.name} <span className="text-white/50">코치</span></div>
          </div>
          <div className="font-display text-5xl font-extrabold italic leading-none text-white/90 group-hover:text-volt">{positionCode(c.position)}</div>
        </div>
        <div className="px-5 py-4">
          <p className="line-clamp-2 text-sm text-slate-700">{c.headline}</p>
          <dl className="mt-3 grid grid-cols-3 divide-x divide-slate-200 rounded-lg bg-slate-50 py-2 text-center">
            <div><dt className="text-[10px] text-slate-500">선수 경력</dt><dd className="font-display text-lg font-extrabold">{careerYears(c.careers)}<span className="text-xs">년</span></dd></div>
            <div className="min-w-0 px-1"><dt className="text-[10px] text-slate-500">최근 소속</dt><dd className="truncate text-sm font-bold leading-7">{c.careers[0]?.team ?? "-"}</dd></div>
            <div><dt className="text-[10px] text-slate-500">1회</dt><dd className="font-display text-lg font-extrabold">{Number.isFinite(minUnit) ? `${Math.round(minUnit / 1000)}K` : "-"}</dd></div>
          </dl>
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            {verified && <span className="rounded bg-volt px-1.5 py-0.5 font-bold text-ink">✓ 경력 검증</span>}
            <span>{c.regions.split(",").join(" · ")}</span>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link href={`/coaches/${c.id}`} {...data} className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-500 hover:shadow">
      <div className="flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xl font-black text-brand-700">{c.user.name.slice(0, 1)}</div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold">{c.user.name} 코치</span>
            <Badge tone="green">{LEVELS[c.topLevel]}</Badge>
            {c.careers.some((x) => x.verified) && <Badge tone="blue">경력 검증</Badge>}
          </div>
          <p className="mt-1 text-sm text-slate-600">{c.headline}</p>
          <p className="mt-2 text-xs text-slate-400">
            {c.position} · {c.careers[0]?.team} · {c.regions.split(",").join(", ")}
          </p>
        </div>
        {Number.isFinite(minUnit) && (
          <div className="text-right">
            <div className="text-xs text-slate-400">1회</div>
            <div className="font-bold">{won(minUnit)}~</div>
          </div>
        )}
      </div>
    </Link>
  );
}
