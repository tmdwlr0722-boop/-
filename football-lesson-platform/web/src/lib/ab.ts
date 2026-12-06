import "server-only";
import { cookies } from "next/headers";
import { db } from "./db";

export type Variant = "A" | "B";
export const AB_EVENTS = ["EXPOSURE", "VIEW_COACH", "SIGNUP", "START_CHECKOUT", "PAID"] as const;
export type AbEventName = (typeof AB_EVENTS)[number];
export const AB_EVENT_LABEL: Record<AbEventName, string> = {
  EXPOSURE: "방문",
  VIEW_COACH: "코치 상세 조회",
  SIGNUP: "회원가입",
  START_CHECKOUT: "결제 시작",
  PAID: "결제 완료",
};

export async function getAb() {
  const c = await cookies();
  const v = c.get("ku_ab")?.value;
  return {
    variant: (v === "B" ? "B" : "A") as Variant,
    visitorId: c.get("ku_vid")?.value ?? null,
    forced: c.get("ku_abf")?.value === "1",
  };
}

export const getVariant = async () => (await getAb()).variant;

/** 방문자당 이벤트 1회만 기록 (강제 지정 방문자는 제외) */
export async function trackAb(event: AbEventName, userId?: string | null) {
  const { variant, visitorId, forced } = await getAb();
  if (!visitorId || forced) return;
  try {
    await db.abEvent.create({ data: { visitorId, variant, event, userId: userId ?? null } });
  } catch {
    // 이미 기록된 이벤트 (unique 제약) — 무시
  }
}
