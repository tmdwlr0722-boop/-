import { db } from "@/lib/db";
import { requireCoach } from "@/lib/coach-page";
import { addProductAction, toggleProductAction } from "@/app/actions/coach";
import { getDefaultFeeRate } from "@/lib/settings";
import { Badge, Button, Card, Field, Flash, Input, PageTitle, Select } from "@/components/ui";
import { CoachTabs } from "@/components/coach-tabs";
import { PRODUCT_KINDS } from "@/lib/constants";
import { won } from "@/lib/time";

export default async function Products({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { coach } = await requireCoach("/coach/products");
  const products = await db.product.findMany({ where: { coachId: coach.id }, orderBy: { createdAt: "asc" } });
  const rate = coach.feeRate ?? (await getDefaultFeeRate());

  return (
    <div>
      <PageTitle sub={`가격은 코치님이 정합니다. 수수료 ${Math.round(rate * 1000) / 10}%를 뺀 금액이 정산됩니다.`}>코치센터</PageTitle>
      <CoachTabs current="/coach/products" status={coach.status} />
      <Flash sp={sp} />
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-2">
          {products.map((p) => {
            const unit = Math.floor(p.price / p.sessionsCount);
            return (
              <Card key={p.id} className={p.active ? "" : "opacity-60"}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2"><Badge tone={p.kind === "GROUP" ? "amber" : "green"}>{PRODUCT_KINDS[p.kind]}</Badge><span className="font-semibold">{p.title}</span></div>
                    <div className="mt-1 text-sm text-slate-500">{p.durationMin}분 · {p.sessionsCount}회 · {p.validDays}일 · {p.location}</div>
                    <div className="mt-1 text-sm"><b>{won(p.price)}</b> <span className="text-slate-400">(회당 {won(unit)} → 정산 약 {won(unit - Math.round(unit * rate))})</span></div>
                  </div>
                  <form action={toggleProductAction}>
                    <input type="hidden" name="productId" value={p.id} />
                    <Button variant={p.active ? "secondary" : "primary"}>{p.active ? "판매 중지" : "판매 시작"}</Button>
                  </form>
                </div>
              </Card>
            );
          })}
          {products.length === 0 && <p className="text-sm text-slate-400">등록된 상품이 없습니다.</p>}
          <p className="text-xs text-slate-400">이미 판매된 상품의 가격은 바꿀 수 없습니다. 새 가격으로 상품을 추가하고 기존 상품의 판매를 중지하세요.</p>
        </div>
        <Card className="lg:self-start">
          <h2 className="mb-3 font-bold">상품 추가</h2>
          <form action={addProductAction} className="space-y-3">
            <Field label="상품명"><Input name="title" placeholder="예: 1:1 기본기 4회 패키지" required /></Field>
            <Field label="종류">
              <Select name="kind" defaultValue="PRIVATE">{Object.entries(PRODUCT_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="횟수"><Input name="sessionsCount" type="number" min={1} max={50} defaultValue={1} required /></Field>
              <Field label="레슨 시간(분)"><Input name="durationMin" type="number" min={30} max={180} defaultValue={60} required /></Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="총 가격(원)"><Input name="price" type="number" min={1000} step={1000} required /></Field>
              <Field label="유효기간(일)"><Input name="validDays" type="number" min={7} max={365} defaultValue={30} required /></Field>
            </div>
            <Field label="소그룹 최대 인원" hint="소그룹일 때만 적용"><Input name="maxPeople" type="number" min={2} max={10} defaultValue={4} /></Field>
            <Field label="장소"><Input name="location" required /></Field>
            <Button className="w-full">등록</Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
