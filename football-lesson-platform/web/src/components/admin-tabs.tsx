import { Tabs } from "./ui";
export const AdminTabs = ({ current }: { current: string }) => (
  <Tabs current={current} items={[
    { href: "/admin", label: "현황" },
    { href: "/admin/coaches", label: "코치" },
    { href: "/admin/bookings", label: "예약" },
    { href: "/admin/refunds", label: "환불" },
    { href: "/admin/settlements", label: "정산" },
    { href: "/admin/tickets", label: "CS" },
    { href: "/admin/experiments", label: "A/B" },
    { href: "/admin/settings", label: "설정" },
  ]} />
);
