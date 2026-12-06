import Link from "next/link";
import { getCurrentUser, hasRole } from "@/lib/auth";
import { logoutAction } from "@/app/actions/auth";
import type { Variant } from "@/lib/ab";

/**
 * 메뉴 노출 규칙
 * - 소비자: 코치 찾기 · 내 레슨
 * - 코치 지원자(승인 전 포함): + 코치센터 (본인 것만)
 * - 관리자(ADMIN_EMAILS): + 관리자
 */
export async function HeaderNav({ variant }: { variant: Variant }) {
  const u = await getCurrentUser();
  const B = variant === "B";
  const link = `rounded-lg px-2 py-1 text-[13px] sm:text-sm ${B ? "text-white/80 hover:bg-white/10 hover:text-white" : "text-slate-600 hover:bg-slate-100"}`;
  return (
    <nav className="-mr-2 flex items-center gap-0.5 overflow-x-auto whitespace-nowrap">
      <Link href="/coaches" className={link}>코치 찾기</Link>
      {u ? (
        <>
          <Link href="/my" className={link}>내 레슨</Link>
          {u.coachStatus && <Link href="/coach" className={link}>코치센터</Link>}
          {hasRole(u, "admin") && <Link href="/admin" className={link}>관리자</Link>}
          <form action={logoutAction}><button className={link}>로그아웃</button></form>
        </>
      ) : (
        <Link href="/login" className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${B ? "bg-volt text-ink" : "bg-brand-600 text-white"}`}>로그인</Link>
      )}
    </nav>
  );
}
