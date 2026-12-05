import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { addStudentAction } from "@/app/actions/member";
import { Button, Card, Field, Flash, Input, PageTitle, Textarea } from "@/components/ui";
import { MyTabs } from "@/components/my-tabs";

export default async function Students({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const u = await requireUser(undefined, "/my/students");
  const students = await db.student.findMany({ where: { guardianId: u.id }, orderBy: { createdAt: "asc" } });
  return (
    <div>
      <PageTitle>내 레슨</PageTitle>
      <MyTabs current="/my/students" />
      <Flash sp={sp} />
      {sp.welcome && <div className="mb-4 rounded-xl bg-brand-50 p-3 text-sm text-brand-700">가입을 환영합니다! 레슨을 받을 분(본인 또는 자녀)을 등록해 주세요.</div>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          {students.map((s) => (
            <Card key={s.id}>
              <div className="font-semibold">{s.name} <span className="text-sm font-normal text-slate-400">{s.birthYear}년생</span></div>
              {s.notes && <p className="mt-1 text-sm text-slate-500">{s.notes}</p>}
            </Card>
          ))}
          {students.length === 0 && <p className="text-sm text-slate-400">등록된 수강자가 없습니다.</p>}
        </div>
        <Card>
          <h2 className="mb-3 font-bold">수강자 추가</h2>
          <form action={addStudentAction} className="space-y-3">
            <input type="hidden" name="next" value={sp.next ?? ""} />
            <Field label="이름"><Input name="name" defaultValue={students.length === 0 ? "" : undefined} required /></Field>
            <Field label="출생연도"><Input name="birthYear" type="number" min={1940} max={2030} placeholder="2015" required /></Field>
            <Field label="코치에게 전할 내용 (선택)" hint="소속 팀, 포지션, 부상 이력, 목표 등"><Textarea name="notes" rows={3} /></Field>
            <Button className="w-full">등록</Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
