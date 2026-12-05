import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { reviewCoachAction, setFeeRateAction } from "@/app/actions/admin";
import { Badge, Button, Card, Flash, Input, PageTitle, Select } from "@/components/ui";
import { AdminTabs } from "@/components/admin-tabs";
import { AGE_GROUPS, LEVELS } from "@/lib/constants";
import { fmtDateKST } from "@/lib/time";

const STATUS: Record<string, [string, "amber" | "green" | "red"]> = { PENDING: ["승인 대기", "amber"], APPROVED: ["활동 중", "green"], REJECTED: ["반려", "red"], SUSPENDED: ["중지", "red"] };

export default async function AdminCoaches({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await requireUser("admin", "/admin/coaches");
  const coaches = await db.coachProfile.findMany({
    include: { user: { select: { name: true, email: true, phone: true } }, careers: true, _count: { select: { products: true } } },
    orderBy: [{ status: "desc" }, { createdAt: "asc" }],
  });
  const order = ["PENDING", "APPROVED", "SUSPENDED", "REJECTED"];
  coaches.sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));

  return (
    <div>
      <PageTitle>관리자</PageTitle>
      <AdminTabs current="/admin/coaches" />
      <Flash sp={sp} />
      <div className="space-y-3">
        {coaches.map((c) => (
          <Card key={c.id} className={c.status === "PENDING" ? "border-amber-300" : ""}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold">{c.user.name}</span>
                  <Badge tone={STATUS[c.status][1]}>{STATUS[c.status][0]}</Badge>
                  <Badge>{LEVELS[c.topLevel]} · {c.position}</Badge>
                  {c.penaltyCount > 0 && <Badge tone="red">경고 {c.penaltyCount}</Badge>}
                </div>
                <p className="mt-1 text-sm text-slate-600">{c.headline}</p>
                <p className="mt-1 text-xs text-slate-400">
                  {c.user.email} · {c.user.phone} · 지원 {fmtDateKST(c.createdAt)} · 지역 {c.regions} · {c.ageGroups.split(",").map((a) => AGE_GROUPS[a]).join(", ")} · 상품 {c._count.products}개
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  정산: {c.bankName} {c.bankAccount} ({c.bankHolder}) · {c.taxType === "INDIVIDUAL" ? "개인 3.3%" : "사업자"} · 경력조회 동의 {c.checkConsent ? "O" : "X"}
                  {c.feeRate !== null && ` · 개별 수수료 ${c.feeRate * 100}%`}
                </p>
              </div>
            </div>
            <ul className="mt-3 space-y-1 rounded-xl bg-slate-50 p-3 text-sm">
              {c.careers.map((x) => (
                <li key={x.id} className="flex flex-wrap items-center gap-2">
                  {x.team} ({LEVELS[x.level]}, {x.startYear}–{x.endYear ?? "현재"})
                  {x.proofUrl ? <a href={x.proofUrl} target="_blank" rel="noreferrer" className="text-brand-600 underline">증빙 보기</a> : <span className="text-slate-400">증빙 없음</span>}
                  {x.verified && <Badge tone="blue">검증됨</Badge>}
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap gap-3">
              <form action={reviewCoachAction} className="flex flex-1 flex-wrap gap-2">
                <input type="hidden" name="coachId" value={c.id} />
                <Input name="note" placeholder="메모 (반려·중지 사유는 코치에게 전달)" className="min-w-48 flex-1" defaultValue={c.reviewNote ?? ""} />
                <Select name="decision" defaultValue={c.status === "APPROVED" ? "suspend" : "approve"} className="!w-auto">
                  <option value="approve">승인 (증빙 경력 검증 처리)</option>
                  <option value="reject">반려</option>
                  <option value="suspend">활동 중지</option>
                </Select>
                <Button>처리</Button>
              </form>
              {c.status === "APPROVED" && (
                <form action={setFeeRateAction} className="flex items-center gap-2 text-sm">
                  <input type="hidden" name="coachId" value={c.id} />
                  <Input name="pct" type="number" step="0.5" min={0} max={50} defaultValue={c.feeRate !== null ? c.feeRate * 100 : ""} placeholder="개별 %" className="!w-24" />
                  <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="clear" />기본값</label>
                  <Button variant="secondary">수수료</Button>
                </form>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
