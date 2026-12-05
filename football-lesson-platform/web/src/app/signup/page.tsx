import Link from "next/link";
import { signupAction } from "@/app/actions/auth";
import { Button, Card, Field, Flash, Input, PageTitle } from "@/components/ui";

export default async function SignupPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  return (
    <div className="mx-auto max-w-sm">
      <PageTitle sub="학부모님은 본인 이름으로 가입 후 자녀를 수강자로 등록하세요.">회원가입</PageTitle>
      <Flash sp={sp} />
      <Card>
        <form action={signupAction} className="space-y-3">
          <input type="hidden" name="next" value={sp.next ?? "/"} />
          <Field label="이름"><Input name="name" required /></Field>
          <Field label="이메일"><Input name="email" type="email" autoComplete="email" required /></Field>
          <Field label="휴대폰 번호" hint="예약 알림(카카오 알림톡)이 발송됩니다."><Input name="phone" inputMode="numeric" placeholder="01012345678" required /></Field>
          <Field label="비밀번호" hint="8자 이상"><Input name="password" type="password" autoComplete="new-password" minLength={8} required /></Field>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="agree" className="mt-1" required />
            <span><Link href="/terms" className="underline">이용약관</Link> 및 개인정보 수집·이용에 동의합니다. (만 14세 미만 자녀 정보는 보호자 동의로 처리됩니다)</span>
          </label>
          <Button className="w-full">가입하기</Button>
        </form>
      </Card>
    </div>
  );
}
