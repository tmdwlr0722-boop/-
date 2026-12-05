import "server-only";
import { redirect } from "next/navigation";
import { BookingError } from "./services/booking";

/** 사용자에게 그대로 보여줄 수 있는 오류 */
export class UserError extends Error {}

type Outcome = string | { to: string } | void;

/**
 * 서버 액션 공통 처리: 예상된 오류는 ?error= 로, 성공 메시지는 ?ok= 로 되돌려 보낸다.
 * (redirect 는 예외로 동작하므로 try 밖에서 호출한다)
 */
export async function attempt(back: string, fn: () => Promise<Outcome>): Promise<void> {
  let result: Outcome = undefined;
  let message: string | null = null;
  try {
    result = await fn();
  } catch (e) {
    if (e instanceof UserError || e instanceof BookingError) message = e.message;
    else throw e;
  }
  const sep = back.includes("?") ? "&" : "?";
  if (message) redirect(`${back}${sep}error=${encodeURIComponent(message)}`);
  if (result && typeof result === "object") redirect(result.to);
  if (typeof result === "string") redirect(`${back}${sep}ok=${encodeURIComponent(result)}`);
  redirect(back);
}

export function str(fd: FormData, key: string, opts: { required?: boolean; max?: number; label?: string } = {}) {
  const v = String(fd.get(key) ?? "").trim();
  if (opts.required !== false && !v) throw new UserError(`${opts.label ?? key} 항목을 입력해 주세요.`);
  if (opts.max && v.length > opts.max) throw new UserError(`${opts.label ?? key} 항목이 너무 깁니다.`);
  return v;
}

export function int(fd: FormData, key: string, label: string, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const n = Number(String(fd.get(key) ?? "").replace(/,/g, ""));
  if (!Number.isInteger(n) || n < min || n > max) throw new UserError(`${label} 값을 확인해 주세요.`);
  return n;
}

/** 내부 경로만 허용 (오픈 리다이렉트 방지) */
export const safeNext = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "");
  return s.startsWith("/") && !s.startsWith("//") ? s : "/";
};
