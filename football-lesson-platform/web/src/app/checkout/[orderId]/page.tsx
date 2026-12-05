import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { mockPayAction } from "@/app/actions/member";
import { paymentProvider, tossClientKey } from "@/lib/payments";
import { Button, Card, Flash, LinkButton, PageTitle } from "@/components/ui";
import { TossPayButton } from "@/components/toss-pay-button";
import { fmtKST, won } from "@/lib/time";

export default async function Checkout({ params, searchParams }: { params: Promise<{ orderId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { orderId } = await params;
  const sp = await searchParams;
  const u = await requireUser(undefined, `/checkout/${orderId}`);
  const order = await db.order.findFirst({
    where: { id: orderId, userId: u.id },
    include: { product: { include: { coach: { include: { user: { select: { name: true } } } } } }, bookings: { include: { slot: true } } },
  });
  if (!order) notFound();
  if (order.status === "PAID") redirect(`/checkout/done?order=${order.id}`);
  const held = order.bookings[0];
  const expired = !held || held.status !== "HELD" || (held.holdExpiresAt && held.holdExpiresAt < new Date());
  const provider = paymentProvider();

  return (
    <div className="mx-auto max-w-md">
      <PageTitle>결제</PageTitle>
      <Flash sp={sp} />
      <Card className="space-y-2 text-sm">
        <Row k="코치" v={`${order.product.coach.user.name} 코치`} />
        <Row k="상품" v={order.product.title} />
        {held && <Row k={order.sessionsCount > 1 ? "첫 레슨" : "레슨 일시"} v={fmtKST(held.slot.startAt)} />}
        <Row k="장소" v={held?.slot.location ?? order.product.location} />
        <div className="border-t border-slate-100 pt-2"><Row k="결제 금액" v={<b className="text-lg">{won(order.amount)}</b>} /></div>
      </Card>
      <div className="mt-4">
        {expired ? (
          <Card className="text-center text-sm">
            <p className="mb-3">결제 대기 시간(10분)이 지났습니다. 다시 시간을 선택해 주세요.</p>
            <LinkButton href={`/book/${order.productId}`}>다시 예약하기</LinkButton>
          </Card>
        ) : provider === "TOSS" ? (
          <TossPayButton clientKey={tossClientKey()} customerKey={u.id} orderId={order.id} orderName={order.product.title} amount={order.amount} customerName={u.name} />
        ) : (
          <form action={mockPayAction}>
            <input type="hidden" name="orderId" value={order.id} />
            <Button className="w-full py-3">테스트 결제하기 (개발용)</Button>
            <p className="mt-2 text-center text-xs text-slate-400">토스페이먼츠 키를 설정하면 실제 결제창으로 바뀝니다.</p>
          </form>
        )}
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="flex justify-between gap-4"><span className="text-slate-500">{k}</span><span className="text-right">{v}</span></div>;
}
