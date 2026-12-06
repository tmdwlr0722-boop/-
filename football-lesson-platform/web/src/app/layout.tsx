import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import "./globals.css";
import { HeaderNav } from "@/components/header-nav";
import { Logo } from "@/components/logo";
import { getVariant } from "@/lib/ab";
import { BRAND } from "@/lib/constants";

export const metadata: Metadata = {
  title: `${BRAND} — 선수 출신 코치 축구 개인레슨 (청주)`,
  description: "프로·대학 선수 출신 코치에게 1:1 축구 레슨을. 예약·결제·일정 관리는 킥업이 합니다.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const variant = await getVariant();
  const B = variant === "B";
  return (
    <html lang="ko" data-variant={variant}>
      <body className="flex min-h-screen flex-col">
        <header className={`sticky top-0 z-10 ${B ? "bg-ink text-white" : "border-b border-slate-200 bg-white/90 backdrop-blur"}`}>
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
            <Logo variant={variant} />
            <Suspense fallback={<div className="h-8 w-24" />}>
              <HeaderNav variant={variant} />
            </Suspense>
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
          <Suspense fallback={<p className="py-20 text-center text-slate-400">불러오는 중…</p>}>{children}</Suspense>
        </main>
        <footer className={`py-6 text-xs ${B ? "bg-ink text-slate-400" : "border-t border-slate-200 bg-white text-slate-500"}`}>
          <div className="mx-auto max-w-5xl space-y-1 px-4">
            <div className="flex gap-4">
              <Link href="/refund-policy">취소·환불 규정</Link>
              <Link href="/terms">이용약관</Link>
              <Link href="/become-coach">코치 지원</Link>
            </div>
            <p>
              {BRAND}는 통신판매중개자로서 레슨 거래의 당사자가 아니며, 레슨 제공에 관한 의무와 책임은 각 코치에게 있습니다. (사업자 정보: 오픈 전 기재)
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
