import { Card, LinkButton } from "@/components/ui";

export default async function Fail({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  return (
    <Card className="mx-auto max-w-md text-center">
      <h1 className="text-xl font-bold">결제가 완료되지 않았습니다</h1>
      <p className="mt-2 text-sm text-slate-500">{sp.message ?? "결제를 취소하셨거나 오류가 발생했습니다."}</p>
      {sp.orderId && <LinkButton href={`/checkout/${sp.orderId}`} className="mt-4">다시 시도</LinkButton>}
    </Card>
  );
}
