import Link from "next/link";
import { loginAction } from "@/app/actions/auth";
import { Button, Card, Field, Flash, Input, PageTitle } from "@/components/ui";

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const next = sp.next ?? "/";
  return (
    <div className="mx-auto max-w-sm">
      <PageTitle>로그인</PageTitle>
      <Flash sp={sp} />
      <Card>
        <form action={loginAction} className="space-y-3">
          <input type="hidden" name="next" value={next} />
          <Field label="이메일"><Input name="email" type="email" autoComplete="email" required /></Field>
          <Field label="비밀번호"><Input name="password" type="password" autoComplete="current-password" required /></Field>
          <Button className="w-full">로그인</Button>
        </form>
        <p className="mt-3 text-center text-xs text-slate-400">카카오 로그인은 정식 오픈 시 제공됩니다.</p>
      </Card>
      <p className="mt-4 text-center text-sm">
        처음이신가요? <Link href={`/signup?next=${encodeURIComponent(next)}`} className="font-semibold text-brand-600">회원가입</Link>
      </p>
    </div>
  );
}
