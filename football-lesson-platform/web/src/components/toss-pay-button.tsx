"use client";
import { useState } from "react";

declare global {
  interface Window {
    TossPayments?: (clientKey: string) => {
      payment: (o: { customerKey: string }) => {
        requestPayment: (o: Record<string, unknown>) => Promise<void>;
      };
    };
  }
}

/** 토스페이먼츠 결제창 (SDK v2). successUrl 로 돌아오면 서버가 승인 API를 호출한다. */
export function TossPayButton(p: { clientKey: string; customerKey: string; orderId: string; orderName: string; amount: number; customerName: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function pay() {
    setBusy(true);
    setErr(null);
    try {
      if (!window.TossPayments) {
        await new Promise<void>((resolve, reject) => {
          const s = document.createElement("script");
          s.src = "https://js.tosspayments.com/v2/standard";
          s.onload = () => resolve();
          s.onerror = () => reject(new Error("결제 모듈을 불러오지 못했습니다."));
          document.head.appendChild(s);
        });
      }
      const payment = window.TossPayments!(p.clientKey).payment({ customerKey: p.customerKey });
      await payment.requestPayment({
        method: "CARD",
        amount: { currency: "KRW", value: p.amount },
        orderId: p.orderId,
        orderName: p.orderName,
        customerName: p.customerName,
        successUrl: `${location.origin}/checkout/toss/success`,
        failUrl: `${location.origin}/checkout/toss/fail`,
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "결제를 진행하지 못했습니다.");
      setBusy(false);
    }
  }

  return (
    <div>
      <button onClick={pay} disabled={busy} className="w-full rounded-xl bg-brand-600 px-4 py-3 font-semibold text-white disabled:opacity-50">
        {busy ? "결제창 여는 중…" : "카드 결제하기"}
      </button>
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
    </div>
  );
}
