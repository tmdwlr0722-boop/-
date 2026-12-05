import Link from "next/link";
import { getCurrentUser, hasRole } from "@/lib/auth";
import { logoutAction } from "@/app/actions/auth";

export async function HeaderNav() {
  const u = await getCurrentUser();
  const link = "rounded-lg px-2 py-1 text-sm text-slate-600 hover:bg-slate-100";
  return (
    <nav className="flex items-center gap-1">
      <Link href="/coaches" className={link}>코치 찾기</Link>
      {u ? (
        <>
          <Link href="/my" className={link}>내 레슨</Link>
          {hasRole(u, "coach") && <Link href="/coach" className={link}>코치센터</Link>}
          {hasRole(u, "admin") && <Link href="/admin" className={link}>관리자</Link>}
          <form action={logoutAction}><button className={link}>로그아웃</button></form>
        </>
      ) : (
        <Link href="/login" className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white">로그인</Link>
      )}
    </nav>
  );
}
