import { Tabs } from "./ui";
export const MyTabs = ({ current }: { current: string }) => (
  <Tabs current={current} items={[
    { href: "/my", label: "예약·수강권" },
    { href: "/my/students", label: "수강자" },
    { href: "/my/inquiries", label: "1:1 문의" },
  ]} />
);
