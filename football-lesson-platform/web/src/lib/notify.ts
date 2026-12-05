import { db } from "./db";

/**
 * 알림 발송. MVP는 DB 기록 + 서버 로그.
 * 운영 전환 시 여기서 카카오 알림톡(솔라피/NHN Cloud 등) API를 호출하도록 교체한다.
 */
export async function notify(userId: string, template: string, message: string) {
  await db.notification.create({ data: { userId, template, message } });
  if (process.env.NODE_ENV !== "test") console.log(`[알림:${template}] → ${userId}: ${message}`);
}
