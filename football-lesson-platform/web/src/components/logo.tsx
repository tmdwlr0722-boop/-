import Link from "next/link";
import type { Variant } from "@/lib/ab";

/** A안: 기존 한글 워드마크 / B안: KICKUP 컨덴스드 이탤릭 + 상승 슬래시 */
export function Logo({ variant }: { variant: Variant }) {
  if (variant === "B") {
    return (
      <Link href="/" aria-label="킥업 홈" className="flex items-center gap-2">
        <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
          <rect width="26" height="26" rx="5" fill="#d4ff3a" />
          <path d="M7 19 L19 7 M12 7 H19 V14" stroke="#0b1220" strokeWidth="3" fill="none" strokeLinecap="square" />
        </svg>
        <span className="font-display text-[22px] font-extrabold italic leading-none tracking-wide text-white">KICKUP</span>
      </Link>
    );
  }
  return (
    <Link href="/" className="text-xl font-black tracking-tight text-brand-600">
      킥업<span className="ml-1 text-xs font-semibold text-slate-400">KickUp</span>
    </Link>
  );
}
