import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { tossConfirm } from "@/lib/payments";
import { confirmOrderPaid } from "@/lib/services/booking";
import { trackAb } from "@/lib/ab";

/** 토스 결제창 성공 → 서버에서 금액 검증 후 승인 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const orderId = q.get("orderId") ?? "";
  const paymentKey = q.get("paymentKey") ?? "";
  const amount = Number(q.get("amount"));
  const u = await getCurrentUser();
  const order = u ? await db.order.findFirst({ where: { id: orderId, userId: u.id } }) : null;
  const back = (msg: string) => NextResponse.redirect(new URL(`/checkout/${orderId}?error=${encodeURIComponent(msg)}`, req.url));
  if (!order) return back("주문을 찾을 수 없습니다.");
  if (order.amount !== amount) return back("결제 금액이 주문 금액과 다릅니다.");
  try {
    const result = await tossConfirm(paymentKey, orderId, amount);
    await confirmOrderPaid(order.id, result);
    await trackAb("PAID", u?.id);
  } catch (e) {
    console.error(e);
    return back(e instanceof Error ? e.message : "결제 승인에 실패했습니다.");
  }
  return NextResponse.redirect(new URL(`/checkout/done?order=${order.id}`, req.url));
}
