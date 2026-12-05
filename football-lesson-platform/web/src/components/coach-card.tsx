import Link from "next/link";
import { Badge } from "./ui";
import { LEVELS } from "@/lib/constants";
import { won } from "@/lib/time";

type Coach = {
  id: string;
  headline: string;
  topLevel: string;
  position: string;
  regions: string;
  ageGroups: string;
  user: { name: string };
  careers: { team: string; verified: boolean }[];
  products: { price: number; sessionsCount: number }[];
};

export function CoachCard({ c }: { c: Coach }) {
  const minUnit = Math.min(...c.products.map((p) => Math.floor(p.price / p.sessionsCount)));
  return (
    <Link href={`/coaches/${c.id}`} data-regions={c.regions} data-ages={c.ageGroups} data-level={c.topLevel} className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-500 hover:shadow">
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
