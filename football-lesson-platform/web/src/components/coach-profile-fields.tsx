import { Field, Input, Select, Textarea } from "./ui";
import { AGE_GROUPS, LEVELS, REGIONS } from "@/lib/constants";

type P = {
  headline?: string; intro?: string; topLevel?: string; position?: string; regions?: string; ageGroups?: string;
  videoUrl?: string | null; bankName?: string | null; bankAccount?: string | null; bankHolder?: string | null; taxType?: string;
};

export function CoachProfileFields({ p = {} }: { p?: P }) {
  const regions = (p.regions ?? "").split(",");
  const ages = (p.ageGroups ?? "").split(",");
  return (
    <div className="space-y-3">
      <Field label="한 줄 소개" hint="예: 前 K리그2 미드필더 · 유소년 기본기 전문"><Input name="headline" defaultValue={p.headline} required maxLength={60} /></Field>
      <Field label="자기소개 · 레슨 방식"><Textarea name="intro" defaultValue={p.intro} required rows={6} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="최고 경력 레벨">
          <Select name="topLevel" defaultValue={p.topLevel ?? "UNIV"}>
            {Object.entries(LEVELS).filter(([k]) => k !== "YOUTH").map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <Field label="포지션"><Input name="position" defaultValue={p.position} placeholder="MF" required /></Field>
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-medium text-slate-700">활동 지역 (청주)</legend>
        <div className="flex flex-wrap gap-3 text-sm">
          {REGIONS.map((r) => <label key={r} className="flex items-center gap-1"><input type="checkbox" name="regions" value={r} defaultChecked={regions.includes(r)} />{r}</label>)}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-1 text-sm font-medium text-slate-700">레슨 가능 연령</legend>
        <div className="flex flex-wrap gap-3 text-sm">
          {Object.entries(AGE_GROUPS).map(([k, v]) => <label key={k} className="flex items-center gap-1"><input type="checkbox" name="ageGroups" value={k} defaultChecked={ages.includes(k)} />{v}</label>)}
        </div>
      </fieldset>
      <Field label="소개 영상 링크 (선택)"><Input name="videoUrl" type="url" defaultValue={p.videoUrl ?? ""} placeholder="https://instagram.com/..." /></Field>
      <div className="rounded-xl bg-slate-50 p-3">
        <p className="mb-2 text-sm font-semibold">정산 정보</p>
        <div className="grid grid-cols-3 gap-2">
          <Field label="은행"><Input name="bankName" defaultValue={p.bankName ?? ""} required /></Field>
          <Field label="계좌번호"><Input name="bankAccount" defaultValue={p.bankAccount ?? ""} required /></Field>
          <Field label="예금주"><Input name="bankHolder" defaultValue={p.bankHolder ?? ""} required /></Field>
        </div>
        <div className="mt-2">
          <Field label="정산 유형" hint="개인은 사업소득 3.3%를 원천징수하고 킥업이 신고·납부합니다.">
            <Select name="taxType" defaultValue={p.taxType ?? "INDIVIDUAL"}>
              <option value="INDIVIDUAL">개인 (3.3% 원천징수)</option>
              <option value="BUSINESS">사업자 (세금계산서)</option>
            </Select>
          </Field>
        </div>
      </div>
    </div>
  );
}

export function CareerFields({ levelName = "level" }: { levelName?: string }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field label="소속팀"><Input name="team" placeholder="예: 충북청주FC / OO대 축구부" required /></Field>
      <Field label="레벨">
        <Select name={levelName} defaultValue="UNIV">
          {Object.entries(LEVELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </Field>
      <Field label="시작 연도"><Input name="startYear" type="number" min={1970} max={2100} required /></Field>
      <Field label="종료 연도" hint="현역이면 비워두세요"><Input name="endYear" type="number" min={1970} max={2100} /></Field>
    </div>
  );
}
