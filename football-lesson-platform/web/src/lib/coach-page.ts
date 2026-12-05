import "server-only";
import { redirect } from "next/navigation";
import { db } from "./db";
import { requireUser } from "./auth";

/** 코치센터 공통: 로그인 + 승인된 코치 프로필 */
export async function requireCoach(path: string) {
  const u = await requireUser(undefined, path);
  const coach = await db.coachProfile.findUnique({ where: { userId: u.id } });
  if (!coach || coach.status !== "APPROVED") redirect("/become-coach");
  return { u, coach };
}
