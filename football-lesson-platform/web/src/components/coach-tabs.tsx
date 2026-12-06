import { Tabs } from "./ui";

const NOTICE: Record<string, [string, string]> = {
  PENDING: ["bg-amber-50 text-amber-800", "지원서 검토 중입니다. 승인되면 프로필이 공개되고 예약을 받을 수 있어요. 그동안 일정과 상품을 미리 준비해 두세요."],
  REJECTED: ["bg-red-50 text-red-700", "코치 지원이 반려되었습니다. 프로필을 보완한 뒤 고객센터로 재검토를 요청해 주세요."],
  SUSPENDED: ["bg-red-50 text-red-700", "코치 활동이 일시 중지되었습니다. 신규 예약이 노출되지 않습니다. 고객센터로 문의해 주세요."],
};

export const CoachTabs = ({ current, status }: { current: string; status?: string }) => (
  <>
    {status && NOTICE[status] && <p className={`mb-4 rounded-xl px-4 py-3 text-sm ${NOTICE[status][0]}`}>{NOTICE[status][1]}</p>}
    <Tabs current={current} items={[
      { href: "/coach", label: "레슨" },
      { href: "/coach/schedule", label: "일정" },
      { href: "/coach/products", label: "상품" },
      { href: "/coach/settlements", label: "정산" },
      { href: "/coach/profile", label: "프로필" },
    ]} />
  </>
);
