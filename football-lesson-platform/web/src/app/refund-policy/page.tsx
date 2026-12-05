import { Card, PageTitle } from "@/components/ui";

export default function RefundPolicy() {
  const row = "border-t border-slate-100";
  return (
    <div className="space-y-4">
      <PageTitle sub="전자상거래법 및 소비자분쟁해결기준(체육시설업)에 따릅니다.">취소·환불 규정</PageTitle>
      <Card>
        <h2 className="mb-2 font-bold">1. 수강권 환불</h2>
        <table className="w-full text-sm">
          <tbody>
            <tr><td className="py-2 font-medium">결제 후 7일 이내 + 미사용</td><td>전액 환불</td></tr>
            <tr className={row}><td className="py-2 font-medium">7일 경과 + 미사용</td><td>결제액의 10% 공제 후 환불</td></tr>
            <tr className={row}><td className="py-2 font-medium">일부 사용</td><td>결제액 − 사용 회차 × 회당 실결제 단가 − 결제액의 10%</td></tr>
            <tr className={row}><td className="py-2 font-medium">코치 귀책(활동 중단 등)</td><td>잔여분 전액 환불 (위약금 없음)</td></tr>
          </tbody>
        </table>
        <p className="mt-2 text-xs text-slate-500">회당 단가는 할인 적용가(실제 결제액 ÷ 횟수)로 계산합니다. 환불은 승인 후 영업일 기준 3일 이내 결제수단으로 처리됩니다.</p>
      </Card>
      <Card>
        <h2 className="mb-2 font-bold">2. 예약 취소·변경</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>레슨 시작 <b>24시간 전까지</b>: 무료 취소·변경 (회차 복원)</li>
          <li>24시간 이내 취소 / 노쇼(시작 15분 후까지 연락 없이 미도착): <b>1회 차감</b></li>
          <li>기상특보·구장 사정·질병(증빙)·가족 경조사는 차감하지 않습니다. 고객센터로 문의해 주세요.</li>
        </ul>
      </Card>
      <Card>
        <h2 className="mb-2 font-bold">3. 코치 사정으로 취소될 때</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>회차 복원 또는 해당 회차 환불 중 선택할 수 있습니다.</li>
          <li>코치의 24시간 이내 취소·노쇼에는 패널티가 적용되며, 누적 시 활동이 제한됩니다.</li>
        </ul>
      </Card>
      <Card>
        <h2 className="mb-2 font-bold">4. 소그룹 레슨</h2>
        <p className="text-sm">최소 인원 미달로 진행이 어려운 경우 레슨 24시간 전까지 안내 후 전액 환불합니다.</p>
      </Card>
    </div>
  );
}
