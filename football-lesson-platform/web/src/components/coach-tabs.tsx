import { Tabs } from "./ui";
export const CoachTabs = ({ current }: { current: string }) => (
  <Tabs current={current} items={[
    { href: "/coach", label: "레슨" },
    { href: "/coach/schedule", label: "일정" },
    { href: "/coach/products", label: "상품" },
    { href: "/coach/settlements", label: "정산" },
    { href: "/coach/profile", label: "프로필" },
  ]} />
);
