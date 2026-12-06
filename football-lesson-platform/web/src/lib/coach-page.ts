import "server-only";
import { redirect } from "next/navigation";
import { db } from "./db";
import { requireUser } from "./auth";

/**
 * 코치센터 공통: 로그인 + 본인 코치 프로필(승인 전 지원자 포함).
 * 다른 사람의 코치 데이터는 절대 조회하지 않는다 (모든 조회는 coach.id 로 한정).
 */
export async function requireCoach(path: string) {
  const u = await requireUser(undefined, path);
  const coach = await db.coachProfile.findUnique({ where: { userId: u.id } });
  if (!coach) redirect("/become-coach");
  return { u, coach };
}
