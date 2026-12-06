import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { AB_EVENTS, AB_EVENT_LABEL, type AbEventName } from "@/lib/ab";
import { Card, PageTitle, Table } from "@/components/ui";
import { AdminTabs } from "@/components/admin-tabs";
import { sampleSizePerArm, twoProportionZTest } from "@/lib/policy/stats";
import { won } from "@/lib/time";

const pct = (v: number | null | undefined, d = 1) => (v == null || !Number.isFinite(v) ? "-" : `${(v * 100).toFixed(d)}%`);

/** 주요 지표: 코치 상세 조회 → 결제 시작 (표본이 적은 초기 단계에서 결제 완료보다 빨리 판정 가능) */
const PRIMARY: [AbEventName, AbEventName] = ["VIEW_COACH", "START_CHECKOUT"];

export default async function ExperimentsPage() {
  await requireUser("admin", "/admin/experiments");
  const [counts, revenue] = await Promise.all([
    db.abEvent.groupBy({ by: ["variant", "event"], _count: { _all: true } }),
    db.order.groupBy({ by: ["abVariant"], where: { paidAt: { not: null }, abVariant: { not: null } }, _count: { _all: true }, _sum: { amount: true } }),
  ]);
  const n = (v: string, e: AbEventName) => counts.find((c) => c.variant === v && c.event === e)?._count._all ?? 0;
  const rev = (v: string) => revenue.find((r) => r.abVariant === v);

  const primary = twoProportionZTest(n("A", PRIMARY[1]), n("A", PRIMARY[0]), n("B", PRIMARY[1]), n("B", PRIMARY[0]));
  const paid = twoProportionZTest(n("A", "PAID"), n("A", "EXPOSURE"), n("B", "PAID"), n("B", "EXPOSURE"));
  const need = sampleSizePerArm(0.2, 0.2); // 기준 20%, +20% 개선 검출
  const minArm = Math.min(n("A", PRIMARY[0]), n("B", PRIMARY[0]));

  let verdict = "표본 수집 중";
  if (primary && minArm >= need) {
    if (primary.pValue < 0.05) verdict = primary.pB > primary.pA ? "B안 우세 (유의)" : "A안 우세 (유의)";
    else verdict = "유의한 차이 없음 → A안 유지";
  }

  return (
    <div>
      <PageTitle sub="디자인 A안(기존) vs B안(스포츠 브랜딩) · 방문자 50:50 무작위 배정 · ?ab=A|B 강제 지정 방문은 집계 제외">A/B 테스트</PageTitle>
      <AdminTabs current="/admin/experiments" />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Card>
          <div className="text-xs text-slate-500">주요 지표 · 코치 조회 → 결제 시작</div>
          <div className="mt-1 text-lg font-bold">A {pct(primary?.pA)} vs B {pct(primary?.pB)}</div>
          <div className="text-xs text-slate-500">상대 차이 {primary?.lift == null ? "-" : `${primary.lift >= 0 ? "+" : ""}${pct(primary.lift)}`} · p = {primary ? primary.pValue.toFixed(3) : "-"}</div>
        </Card>
        <Card>
          <div className="text-xs text-slate-500">판정</div>
          <div className="mt-1 text-lg font-bold">{verdict}</div>
          <div className="text-xs text-slate-500">군당 코치 조회 {minArm.toLocaleString()} / 목표 {need.toLocaleString()}명</div>
        </Card>
        <Card>
          <div className="text-xs text-slate-500">보조 지표 · 방문 → 결제 완료</div>
          <div className="mt-1 text-lg font-bold">A {pct(paid?.pA, 2)} vs B {pct(paid?.pB, 2)}</div>
          <div className="text-xs text-slate-500">p = {paid ? paid.pValue.toFixed(3) : "-"}</div>
        </Card>
      </div>

      <h2 className="mb-2 font-bold">단계별 퍼널 (순 방문자 기준)</h2>
      <Table
        head={["단계", "A 방문자", "A 방문 대비", "B 방문자", "B 방문 대비", "B vs A p값"]}
        rows={AB_EVENTS.map((e) => {
          const t = twoProportionZTest(n("A", e), n("A", "EXPOSURE"), n("B", e), n("B", "EXPOSURE"));
          return [
            AB_EVENT_LABEL[e],
            n("A", e).toLocaleString(),
            pct(t?.pA),
            n("B", e).toLocaleString(),
            pct(t?.pB),
            e === "EXPOSURE" || !t ? "-" : t.pValue.toFixed(3),
          ];
        })}
      />

      <h2 className="mb-2 mt-6 font-bold">매출 (결제 시점의 배정안 기준)</h2>
      <Table
        head={["안", "결제 건수", "결제 금액", "방문자당 매출"]}
        rows={(["A", "B"] as const).map((v) => {
          const r = rev(v);
          const visitors = n(v, "EXPOSURE");
          return [`${v}안`, (r?._count._all ?? 0).toLocaleString(), won(r?._sum.amount ?? 0), visitors ? won(Math.round((r?._sum.amount ?? 0) / visitors)) : "-"];
        })}
      />

      <Card className="mt-6 text-sm leading-relaxed text-slate-600">
        <b>판정 규칙</b> — 최소 2주(주중·주말 포함) 실행, 군당 코치 조회 {need.toLocaleString()}명 이상 모인 뒤 주요 지표의 p &lt; 0.05일 때만 승자를 정합니다.
        중간에 결과를 보고 조기 종료하지 마세요(거짓 양성 증가). 차이가 없으면 운영 비용이 낮은 A안을 유지합니다.
        <br />결제 완료율 비교는 기준 2%에서 +30% 개선을 검출하려면 군당 약 {sampleSizePerArm(0.02, 0.3).toLocaleString()}명이 필요해 초기에는 참고용입니다.
      </Card>
    </div>
  );
}
