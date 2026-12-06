import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";
import { DAY } from "./time";

const COOKIE = "ku_session";
const SESSION_DAYS = 30;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * DAY);
  await db.session.create({ data: { id: hash(token), userId, expiresAt } });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: hash(token) } });
  store.delete(COOKIE);
}

export type Role = "member" | "coach" | "admin";
export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/**
 * 관리자는 환경변수 ADMIN_EMAILS(쉼표 구분)에 등록된 이메일만 가능하다.
 * DB 의 roles 값으로는 관리자가 될 수 없다 (가입·조작으로 권한 상승 불가).
 */
/** 데모용 관리자 계정 — 비밀번호가 공개돼 있으므로 운영(production)에서는 관리자로 인정하지 않는다 */
const DEMO_ADMIN = "admin@kickup.kr";
export const adminEmails = () =>
  (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e && !(process.env.NODE_ENV === "production" && e === DEMO_ADMIN));

export const getCurrentUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const s = await db.session.findUnique({
    where: { id: hash(token) },
    include: { user: { include: { coachProfile: { select: { id: true, status: true } } } } },
  });
  if (!s || s.expiresAt < new Date()) return null;
  const { passwordHash: _omit, coachProfile, ...user } = s.user;
  void _omit;
  const roleList: Role[] = ["member"];
  if (coachProfile?.status === "APPROVED") roleList.push("coach");
  if (adminEmails().includes(user.email.toLowerCase())) roleList.push("admin");
  return {
    ...user,
    roleList,
    /** 코치 지원서를 낸 사람(승인 전 포함)은 본인 코치센터를 볼 수 있다 */
    coachStatus: coachProfile?.status ?? null,
  };
});

export const hasRole = (u: { roleList: Role[] } | null, r: Role) => !!u && u.roleList.includes(r);

/** 로그인(및 역할) 필수. 서버 액션·페이지 모두에서 호출 */
export async function requireUser(role?: Role, next = "/") {
  const u = await getCurrentUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (role && !hasRole(u, role)) redirect("/?denied=1");
  return u;
}
