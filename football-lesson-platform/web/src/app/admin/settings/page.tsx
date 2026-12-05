import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { setFeeRateAction } from "@/app/actions/admin";
import { getDefaultFeeRate } from "@/lib/settings";
import { paymentProvider } from "@/lib/payments";
import { Button, Card, Field, Flash, Input, PageTitle, Table } from "@/components/ui";
import { AdminTabs } from "@/components/admin-tabs";
import { fmtKST } from "@/lib/time";

export default async function AdminSettings({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await requireUser("admin", "/admin/settings");
  const [rate, notifications, logs] = await Promise.all([
    getDefaultFeeRate(),
    db.notification.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
  ]);
  return (
    <div>
      <PageTitle>관리자</PageTitle>
      <AdminTabs current="/admin/settings" />
      <Flash sp={sp} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-bold">기본 수수료율</h2>
          <form action={setFeeRateAction} className="flex items-end gap-2">
            <Field label="새 주문부터 적용 (코치별 예외는 코치 탭)"><Input name="pct" type="number" step="0.5" min={0} max={50} defaultValue={rate * 100} required /></Field>
            <Button>저장</Button>
          </form>
        </Card>
        <Card>
          <h2 className="mb-2 font-bold">연동 상태</h2>
          <ul className="space-y-1 text-sm">
            <li>결제: {paymentProvider() === "TOSS" ? "토스페이먼츠" : "테스트 결제 (토스 키 미설정)"}</li>
            <li>알림: 기록만 저장 (카카오 알림톡 미연동)</li>
            <li>정산 지급: 수동 이체 (토스 지급대행 미연동)</li>
          </ul>
        </Card>
      </div>
      <h2 className="mb-2 mt-6 font-bold">최근 알림 발송 기록</h2>
      <Table head={["시각", "종류", "내용"]} rows={notifications.map((n) => [fmtKST(n.createdAt), n.template, n.message])} />
      <h2 className="mb-2 mt-6 font-bold">관리자 작업 기록</h2>
      <Table head={["시각", "작업", "대상", "내용"]} rows={logs.map((l) => [fmtKST(l.createdAt), l.action, l.target.slice(0, 10), l.detail ?? ""])} />
    </div>
  );
}
