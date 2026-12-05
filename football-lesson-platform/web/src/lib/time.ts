/** KST(UTC+9, 서머타임 없음) 변환 유틸 */
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
export const HOUR = 60 * 60 * 1000;
export const DAY = 24 * HOUR;

/** KST 기준 연·월·일·요일 */
export function kstParts(d: Date) {
  const k = new Date(d.getTime() + KST_OFFSET_MS);
  return {
    year: k.getUTCFullYear(),
    month: k.getUTCMonth() + 1,
    day: k.getUTCDate(),
    weekday: k.getUTCDay(),
    hour: k.getUTCHours(),
    minute: k.getUTCMinutes(),
  };
}

/** KST 날짜 + "HH:mm" → UTC Date */
export function kstToUtc(year: number, month: number, day: number, hhmm: string): Date {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(Date.UTC(year, month - 1, day, h, m) - KST_OFFSET_MS);
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
export const weekdayName = (n: number) => WEEKDAYS[n];

const pad = (n: number) => String(n).padStart(2, "0");

/** 예: 12/7(토) 18:00 */
export function fmtKST(d: Date) {
  const p = kstParts(d);
  return `${p.month}/${p.day}(${WEEKDAYS[p.weekday]}) ${pad(p.hour)}:${pad(p.minute)}`;
}
export function fmtDateKST(d: Date) {
  const p = kstParts(d);
  return `${p.year}.${pad(p.month)}.${pad(p.day)}`;
}
export function dayKeyKST(d: Date) {
  const p = kstParts(d);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
