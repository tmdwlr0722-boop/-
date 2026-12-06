import { db } from "@/lib/db";
import { requireCoach } from "@/lib/coach-page";
import { addCareerAction, updateCoachProfileAction } from "@/app/actions/coach";
import { Badge, Button, Card, Field, Flash, Input, LinkButton, PageTitle } from "@/components/ui";
import { CoachTabs } from "@/components/coach-tabs";
import { CareerFields, CoachProfileFields } from "@/components/coach-profile-fields";
import { LEVELS } from "@/lib/constants";

export default async function CoachProfilePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { coach } = await requireCoach("/coach/profile");
  const careers = await db.career.findMany({ where: { coachId: coach.id }, orderBy: { startYear: "desc" } });
  return (
    <div>
      <PageTitle>코치센터</PageTitle>
      <CoachTabs current="/coach/profile" status={coach.status} />
      <Flash sp={sp} />
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold">프로필</h2>
            <LinkButton href={`/coaches/${coach.id}`} variant="secondary">내 공개 페이지</LinkButton>
          </div>
          <form action={updateCoachProfileAction} className="space-y-4">
            <CoachProfileFields p={coach} />
            <Button className="w-full">저장</Button>
          </form>
        </Card>
        <div className="space-y-4 lg:self-start">
          <Card>
            <h2 className="mb-2 font-bold">선수 경력</h2>
            <ul className="space-y-2 text-sm">
              {careers.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2">
                  <span>{c.team} <span className="text-slate-400">({LEVELS[c.level]}, {c.startYear}–{c.endYear ?? "현재"})</span></span>
                  {c.verified ? <Badge tone="blue">검증됨</Badge> : <Badge>검증 대기</Badge>}
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <h2 className="mb-3 font-bold">경력 추가</h2>
            <form action={addCareerAction} className="space-y-3">
              <CareerFields />
              <Field label="증빙 링크 (선택)"><Input name="proofUrl" type="url" /></Field>
              <Button className="w-full" variant="secondary">추가</Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
