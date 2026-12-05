import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Card, LinkButton } from "@/components/ui";
import { fmtKST } from "@/lib/time";

export default async function Done({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const u = await requireUser(undefined, "/my");
  const order = await db.order.findFirst({ where: { id: sp.order ?? "", userId: u.id }, include: { product: true, pass: { include: { bookings: { where: { status: "CONFIRMED" }, include: { slot: true } } } } } });
  const first = order?.pass?.bookings[0];
  return (
    <div className="mx-auto max-w-md text-center">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-brand-100 text-3xl">⚽</div>
      <h1 className="text-2xl font-bold">결제가 완료되었습니다</h1>
      <Card className="mt-5 text-sm">
        <p className="font-semibold">{order?.product.title}</p>
        {first ? <p className="mt-1">첫 레슨: {fmtKST(first.slot.startAt)} · {first.slot.location}</p> : <p className="mt-1 text-amber-700">선택한 시간이 마감되어 수강권만 발급되었습니다. 다른 시간을 예약해 주세요.</p>}
        {order?.pass && order.pass.remaining > 0 && <p className="mt-1 text-slate-500">남은 {order.pass.remaining}회는 &lsquo;내 레슨&rsquo;에서 예약할 수 있어요.</p>}
      </Card>
      <LinkButton href="/my" className="mt-5">내 레슨 보기</LinkButton>
    </div>
  );
}
