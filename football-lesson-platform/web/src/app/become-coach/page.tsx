import { applyCoachAction } from "@/app/actions/coach";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Badge, Button, Card, Field, Flash, Input, LinkButton, PageTitle } from "@/components/ui";
import { CareerFields, CoachProfileFields } from "@/components/coach-profile-fields";

const STATUS: Record<string, [string, "amber" | "green" | "red" | "slate"]> = {
  PENDING: ["검토 중", "amber"], APPROVED: ["승인 완료", "green"], REJECTED: ["반려", "red"], SUSPENDED: ["활동 중지", "red"],
};

export default async function BecomeCoach({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const u = await getCurrentUser();
  const profile = u ? await db.coachProfile.findUnique({ where: { userId: u.id } }) : null;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <section className="rounded-3xl bg-ink px-6 py-8 text-white">
        <p className="text-sm font-semibold text-brand-500">킥업 코치 모집 · 청주</p>
        <h1 className="mt-2 text-2xl font-black">레슨만 하세요.<br />나머지는 킥업이 합니다.</h1>
        <ul className="mt-4 space-y-1 text-sm text-slate-300">
          <li>✔ 수강생 모집·광고 · 예약·일정 관리 · 결제·환불·CS 대행</li>
          <li>✔ 가격은 코치님이 직접 결정</li>
          <li>✔ 수수료 10% · 매주 정산 (개인은 3.3% 원천징수 후 지급)</li>
        </ul>
        <p className="mt-3 text-xs text-slate-400">예: 1회 50,000원 레슨 → 수수료 5,000원 → 원천징수 후 약 43,520원 입금</p>
      </section>
      <Flash sp={sp} />

      {!u && (
        <Card className="text-center">
          <p className="mb-3 text-sm">코치 지원은 회원가입 후 진행할 수 있습니다.</p>
          <LinkButton href="/signup?next=/become-coach">가입하고 지원하기</LinkButton>
        </Card>
      )}

      {u && profile && (
        <Card>
          <div className="flex items-center justify-between">
            <span className="font-semibold">지원 상태</span>
            <Badge tone={STATUS[profile.status][1]}>{STATUS[profile.status][0]}</Badge>
          </div>
          {profile.reviewNote && <p className="mt-2 text-sm text-slate-600">운영팀 메모: {profile.reviewNote}</p>}
          {profile.status === "APPROVED" && <LinkButton href="/coach" className="mt-3">코치센터로 이동</LinkButton>}
        </Card>
      )}

      {u && !profile && (
        <Card>
          <h2 className="mb-4 text-lg font-bold">코치 지원서</h2>
          <form action={applyCoachAction} className="space-y-5">
            <CoachProfileFields />
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="mb-2 text-sm font-semibold">대표 선수 경력 (검증용)</p>
              <CareerFields levelName="careerLevel" />
              <div className="mt-3">
                <Field label="증빙 링크" hint="선수 등록 확인서, 경기 기록·기사, 팀 명단 등 (구글 드라이브 링크 가능)">
                  <Input name="proofUrl" type="url" required />
                </Field>
              </div>
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="checkConsent" className="mt-1" />
              <span>미성년자 레슨을 위한 성범죄·아동학대 경력 조회에 동의합니다. (유소년·청소년 레슨 시 필수)</span>
            </label>
            <Button className="w-full">지원하기</Button>
          </form>
        </Card>
      )}
    </div>
  );
}
