import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { openSlots } from "@/lib/queries";
import { startCheckoutAction } from "@/app/actions/member";
import { Button, Card, Flash, LinkButton, PageTitle } from "@/components/ui";
import { SlotPicker } from "@/components/slot-picker";
import { PRODUCT_KINDS } from "@/lib/constants";
import { won } from "@/lib/time";

export default async function BookPage({ params, searchParams }: { params: Promise<{ productId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { productId } = await params;
  const sp = await searchParams;
  const u = await requireUser(undefined, `/book/${productId}`);
  const p = await db.product.findFirst({ where: { id: productId, active: true, coach: { status: "APPROVED" } }, include: { coach: { include: { user: { select: { name: true } } } } } });
  if (!p) notFound();
  const [students, slots] = await Promise.all([
    db.student.findMany({ where: { guardianId: u.id }, orderBy: { createdAt: "asc" } }),
    openSlots(p.coachId, { group: p.kind === "GROUP" }),
  ]);

  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle sub={`${p.coach.user.name} 코치 · ${PRODUCT_KINDS[p.kind]} · ${p.location}`}>{p.title}</PageTitle>
      <Flash sp={sp} />
      {students.length === 0 ? (
        <Card className="text-center">
          <p className="mb-3 text-sm">레슨을 받을 수강자(본인 또는 자녀)를 먼저 등록해 주세요.</p>
          <LinkButton href={`/my/students?next=/book/${p.id}`}>수강자 등록하기</LinkButton>
        </Card>
      ) : (
        <form action={startCheckoutAction} className="space-y-4">
          <input type="hidden" name="productId" value={p.id} />
          <Card>
            <h2 className="mb-2 font-semibold">1. 수강자</h2>
            <div className="flex flex-wrap gap-2">
              {students.map((s, i) => (
                <label key={s.id} className="cursor-pointer">
                  <input type="radio" name="studentId" value={s.id} defaultChecked={i === 0} className="peer sr-only" />
                  <span className="block rounded-lg border border-slate-300 px-3 py-1.5 text-sm peer-checked:border-brand-600 peer-checked:bg-brand-50 peer-checked:text-brand-700">
                    {s.name} ({s.birthYear})
                  </span>
                </label>
              ))}
              <Link href={`/my/students?next=/book/${p.id}`} className="px-2 py-1.5 text-sm text-brand-600">+ 추가</Link>
            </div>
          </Card>
          <Card>
            <h2 className="mb-2 font-semibold">2. {p.sessionsCount > 1 ? "첫 레슨 시간" : "레슨 시간"}</h2>
            {p.sessionsCount > 1 && <p className="mb-2 text-xs text-slate-500">나머지 {p.sessionsCount - 1}회는 결제 후 &lsquo;내 레슨&rsquo;에서 원하는 시간에 예약하세요.</p>}
            <SlotPicker slots={slots} />
          </Card>
          <Card>
            <div className="flex items-center justify-between">
              <span className="font-semibold">결제 금액</span>
              <span className="text-xl font-black">{won(p.price)}</span>
            </div>
            <ul className="mt-3 space-y-1 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
              <li>• 결제 후 7일 이내 미사용 시 전액 환불</li>
              <li>• 레슨 24시간 전까지 무료 취소·변경</li>
              <li>• 24시간 이내 취소·노쇼 시 1회 차감</li>
            </ul>
            <label className="mt-3 flex items-start gap-2 text-sm">
              <input type="checkbox" name="agree" className="mt-1" required />
              <span><Link href="/refund-policy" target="_blank" className="underline">취소·환불 규정</Link>을 확인했으며 동의합니다.</span>
            </label>
            <Button className="mt-4 w-full" disabled={!slots.length}>결제하기</Button>
            <p className="mt-2 text-center text-xs text-slate-400">선택한 시간은 10분간 임시로 잡아둡니다.</p>
          </Card>
        </form>
      )}
    </div>
  );
}
