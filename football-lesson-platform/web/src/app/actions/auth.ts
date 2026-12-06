"use server";
import { trackAb } from "@/lib/ab";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { createSession, destroySession } from "@/lib/auth";
import { attempt, safeNext, str, UserError } from "@/lib/action-utils";

export async function signupAction(fd: FormData) {
  const next = safeNext(fd.get("next"));
  await attempt(`/signup?next=${encodeURIComponent(next)}`, async () => {
    const name = str(fd, "name", { label: "이름", max: 30 });
    const email = str(fd, "email", { label: "이메일", max: 100 }).toLowerCase();
    const phone = str(fd, "phone", { label: "휴대폰 번호", max: 20 }).replace(/[^0-9]/g, "");
    const password = str(fd, "password", { label: "비밀번호", max: 100 });
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new UserError("이메일 형식을 확인해 주세요.");
    if (!/^01\d{8,9}$/.test(phone)) throw new UserError("휴대폰 번호를 확인해 주세요.");
    if (password.length < 8) throw new UserError("비밀번호는 8자 이상이어야 합니다.");
    if (fd.get("agree") !== "on") throw new UserError("이용약관과 개인정보 처리방침에 동의해 주세요.");
    if (await db.user.findUnique({ where: { email } })) throw new UserError("이미 가입된 이메일입니다.");

    let utm: { s?: string; c?: string } = {};
    try {
      utm = JSON.parse((await cookies()).get("ku_utm")?.value ?? "{}");
    } catch {}
    const user = await db.user.create({
      data: { name, email, phone, passwordHash: await bcrypt.hash(password, 10), utmSource: utm.s ?? null, utmCampaign: utm.c ?? null },
    });
    // 성인 수강생은 본인을 수강자로 바로 등록할 수 있도록 안내 (자녀는 마이페이지에서 추가)
    await createSession(user.id);
    await trackAb("SIGNUP", user.id);
    return { to: next === "/" ? "/my/students?welcome=1" : next };
  });
}

/** 로그인 무작위 대입 방지: 15분 동안 같은 이메일 5회, 같은 IP 20회 실패 시 차단 */
const LOGIN_WINDOW_MIN = 15;
const MAX_FAIL_PER_EMAIL = 5;
const MAX_FAIL_PER_IP = 20;
async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}

export async function loginAction(fd: FormData) {
  const next = safeNext(fd.get("next"));
  await attempt(`/login?next=${encodeURIComponent(next)}`, async () => {
    const email = str(fd, "email", { label: "이메일" }).toLowerCase();
    const password = str(fd, "password", { label: "비밀번호" });
    const ip = await clientIp();
    const since = new Date(Date.now() - LOGIN_WINDOW_MIN * 60000);
    const [byEmail, byIp] = await Promise.all([
      db.loginAttempt.count({ where: { email, createdAt: { gte: since } } }),
      db.loginAttempt.count({ where: { ip, createdAt: { gte: since } } }),
    ]);
    if (byEmail >= MAX_FAIL_PER_EMAIL || byIp >= MAX_FAIL_PER_IP) {
      throw new UserError(`로그인 실패가 많아 잠시 막았습니다. ${LOGIN_WINDOW_MIN}분 뒤 다시 시도해 주세요.`);
    }
    const user = await db.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      await db.loginAttempt.create({ data: { email, ip } });
      throw new UserError("이메일 또는 비밀번호가 올바르지 않습니다.");
    }
    await db.loginAttempt.deleteMany({ where: { email } });
    await createSession(user.id);
    return { to: next };
  });
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}
