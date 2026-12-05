/**
 * 결제 게이트웨이 추상화
 * - TOSS_SECRET_KEY 가 설정되어 있으면 토스페이먼츠, 없으면 MOCK(개발·테스트용 가짜 결제)
 * - 금액 검증은 항상 서버(주문 금액)를 기준으로 한다.
 */
export type ProviderName = "MOCK" | "TOSS";

export const paymentProvider = (): ProviderName => (process.env.TOSS_SECRET_KEY ? "TOSS" : "MOCK");
export const tossClientKey = () => process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ?? "";

const TOSS_API = "https://api.tosspayments.com/v1";
const tossAuth = () => "Basic " + Buffer.from(`${process.env.TOSS_SECRET_KEY}:`).toString("base64");

export interface ConfirmResult {
  provider: ProviderName;
  providerKey: string;
  method?: string;
  amount: number;
  raw?: string;
}

/** 토스 결제 승인 (successUrl 로 돌아온 뒤 서버에서 호출) */
export async function tossConfirm(paymentKey: string, orderId: string, amount: number): Promise<ConfirmResult> {
  const res = await fetch(`${TOSS_API}/payments/confirm`, {
    method: "POST",
    headers: { Authorization: tossAuth(), "Content-Type": "application/json", "Idempotency-Key": `confirm-${orderId}` },
    body: JSON.stringify({ paymentKey, orderId, amount }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`토스 결제 승인 실패: ${body.code} ${body.message}`);
  return { provider: "TOSS", providerKey: paymentKey, method: body.method, amount: body.totalAmount, raw: JSON.stringify(body) };
}

/** 결제 취소(부분 취소 포함) */
export async function cancelPayment(provider: string, providerKey: string, amount: number, reason: string, idemKey: string) {
  if (amount <= 0) return;
  if (provider === "MOCK") return;
  const res = await fetch(`${TOSS_API}/payments/${providerKey}/cancel`, {
    method: "POST",
    headers: { Authorization: tossAuth(), "Content-Type": "application/json", "Idempotency-Key": idemKey },
    body: JSON.stringify({ cancelReason: reason, cancelAmount: amount }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(`토스 결제 취소 실패: ${body.code ?? res.status} ${body.message ?? ""}`);
  }
}
