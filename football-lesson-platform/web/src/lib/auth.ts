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

export const getCurrentUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const s = await db.session.findUnique({ where: { id: hash(token) }, include: { user: true } });
  if (!s || s.expiresAt < new Date()) return null;
  const { passwordHash: _omit, ...user } = s.user;
  void _omit;
  return { ...user, roleList: user.roles.split(",") as Role[] };
});

export const hasRole = (u: { roles: string } | null, r: Role) => !!u && u.roles.split(",").includes(r);

/** 로그인(및 역할) 필수. 서버 액션·페이지 모두에서 호출 */
export async function requireUser(role?: Role, next = "/") {
  const u = await getCurrentUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (role && !hasRole(u, role)) redirect("/?denied=1");
  return u;
}
