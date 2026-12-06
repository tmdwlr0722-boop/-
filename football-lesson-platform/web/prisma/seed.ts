/** 개발용 샘플 데이터. 실행: npm run db:seed  (모든 계정 비밀번호: kickup1234) */
import bcrypt from "bcryptjs";
import { db } from "../src/lib/db";
import { syncCoachSlots } from "../src/lib/services/slots";
import { bookWithPass, confirmOrderPaid, markByCoach, startCheckout } from "../src/lib/services/booking";
import { DAY, HOUR, kstParts, kstToUtc } from "../src/lib/time";

async function main() {
  // 운영(PostgreSQL 또는 production)에서는 데모 계정(공개 비밀번호)을 절대 만들지 않는다
  const isProd = process.env.NODE_ENV === "production" || /^postgres/.test(process.env.DATABASE_URL ?? "");
  if (isProd && process.env.SEED_DEMO !== "1") {
    console.log("운영 환경이라 데모 데이터를 만들지 않습니다. (필요하면 SEED_DEMO=1)");
    return;
  }
  if (await db.user.count()) {
    console.log("이미 데이터가 있어 건너뜁니다.");
    return;
  }
  const passwordHash = await bcrypt.hash("kickup1234", 10);
  const user = (email: string, name: string, roles: string) => db.user.create({ data: { email, name, phone: "01000000000", roles, passwordHash } });

  await user("admin@kickup.kr", "운영자", "member"); // 관리자 권한은 .env 의 ADMIN_EMAILS 로 부여
  const member = await user("parent@kickup.kr", "김학부모", "member");
  await db.student.create({ data: { guardianId: member.id, name: "김민준", birthYear: 2015, notes: "초3, 클럽 윙어. 왼발 슈팅 보완 희망" } });

  const coaches = [
    { email: "coach1@kickup.kr", name: "박도현", headline: "前 K리그2 미드필더 · 유소년 기본기 전문", topLevel: "PRO", position: "MF", regions: "흥덕구,서원구", ageGroups: "KIDS,TEEN",
      intro: "프로 6년, 은퇴 후 유소년 지도 4년.\n볼 터치·패스·시야를 1:1로 잡아드립니다. 매 레슨 후 영상 피드백 제공.",
      career: { team: "충북 연고 K리그2 구단", level: "PRO", startYear: 2015, endYear: 2021 },
      products: [
        { title: "1:1 기본기 레슨 60분", kind: "PRIVATE", sessionsCount: 1, price: 55000, validDays: 30 },
        { title: "1:1 기본기 4회 패키지", kind: "PRIVATE", sessionsCount: 4, price: 200000, validDays: 60 },
      ],
      rules: [[2, "17:00", "20:00", 1], [4, "17:00", "20:00", 1], [6, "10:00", "12:00", 1]] },
    { email: "coach2@kickup.kr", name: "이준서", headline: "대학 U리그 출신 스트라이커 · 슈팅·결정력", topLevel: "UNIV", position: "FW", regions: "상당구,청원구", ageGroups: "TEEN,ADULT",
      intro: "청주 지역 대학 축구부 주장 출신.\n엘리트 진학 준비생, 성인 조기축구 실력 향상 모두 환영합니다.",
      career: { team: "청주 소재 대학 축구부", level: "UNIV", startYear: 2016, endYear: 2020 },
      products: [
        { title: "슈팅 집중 1:1 60분", kind: "PRIVATE", sessionsCount: 1, price: 45000, validDays: 30 },
        { title: "8회 집중 패키지", kind: "PRIVATE", sessionsCount: 8, price: 320000, validDays: 90 },
      ],
      rules: [[1, "19:00", "22:00", 1], [3, "19:00", "22:00", 1]] },
    { email: "coach3@kickup.kr", name: "최유나", headline: "WK리그 출신 · 초등 소그룹 레슨", topLevel: "PRO", position: "DF", regions: "오창,청원구", ageGroups: "KIDS",
      intro: "WK리그 5년 경력. 초등 저학년 소그룹(최대 4명)으로 즐겁게 기초를 다집니다.",
      career: { team: "WK리그 구단", level: "PRO", startYear: 2014, endYear: 2019 },
      products: [
        { title: "초등 소그룹 레슨 (최대 4명)", kind: "GROUP", sessionsCount: 1, price: 25000, validDays: 30, maxPeople: 4 },
        { title: "초등 소그룹 4회", kind: "GROUP", sessionsCount: 4, price: 90000, validDays: 45, maxPeople: 4 },
      ],
      rules: [[6, "14:00", "16:00", 4], [0, "10:00", "12:00", 4]] },
  ] as const;

  for (const c of coaches) {
    const u = await user(c.email, c.name, "member,coach");
    const profile = await db.coachProfile.create({
      data: {
        userId: u.id, status: "APPROVED", approvedAt: new Date(), headline: c.headline, intro: c.intro, topLevel: c.topLevel, position: c.position,
        regions: c.regions, ageGroups: c.ageGroups, bankName: "농협", bankAccount: "000-0000-0000-00", bankHolder: c.name, checkConsent: true,
        careers: { create: { ...c.career, proofUrl: "https://example.com/proof", verified: true } },
      },
    });
    const location = c.regions.split(",")[0] + " 인조잔디 구장";
    for (const p of c.products) await db.product.create({ data: { coachId: profile.id, durationMin: 60, location, maxPeople: 1, ...p } });
    for (const [weekday, startTime, endTime, capacity] of c.rules) await db.availabilityRule.create({ data: { coachId: profile.id, weekday, startTime, endTime, capacity, location } });
    await syncCoachSlots(profile.id);
  }

  // 승인 대기 코치 1명 (관리자 승인 화면 확인용)
  const p = await user("applicant@kickup.kr", "정하늘", "member");
  await db.coachProfile.create({
    data: {
      userId: p.id, headline: "고교 엘리트 출신 골키퍼 코치", intro: "골키퍼 전문 레슨", topLevel: "HIGH", position: "GK", regions: "서원구", ageGroups: "TEEN",
      bankName: "국민", bankAccount: "000", bankHolder: "정하늘", checkConsent: true,
      careers: { create: { team: "청주 소재 고교 축구부", level: "HIGH", startYear: 2017, endYear: 2019, proofUrl: "https://example.com/proof" } },
    },
  });
  await seedHistory();
  console.log("샘플 데이터 생성 완료. 비밀번호: kickup1234");
}

main().finally(() => db.$disconnect());

/** 화면 확인용 과거 이용 기록: 완료 레슨·피드백·노쇼·출석 체크 대기·환불 신청·문의 */
async function seedHistory() {
  const now = new Date();
  const parent = await db.user.findUniqueOrThrow({ where: { email: "parent@kickup.kr" } });
  const child = await db.student.findFirstOrThrow({ where: { guardianId: parent.id } });
  const coach1 = await db.coachProfile.findFirstOrThrow({ where: { user: { email: "coach1@kickup.kr" } } });
  const coach2 = await db.coachProfile.findFirstOrThrow({ where: { user: { email: "coach2@kickup.kr" } } });
  const admin = await db.user.findUniqueOrThrow({ where: { email: "admin@kickup.kr" } });

  // n일 전 KST hh:mm 에 과거 슬롯 생성
  const pastSlot = async (coachId: string, daysAgo: number, hhmm: string, location: string) => {
    const k = kstParts(new Date(now.getTime() - daysAgo * DAY));
    const startAt = kstToUtc(k.year, k.month, k.day, hhmm);
    return db.timeSlot.create({ data: { coachId, startAt, endAt: new Date(startAt.getTime() + HOUR), location } });
  };
  const before = (slot: { startAt: Date }) => new Date(slot.startAt.getTime() - 2 * DAY);
  const after = (slot: { endAt: Date }) => new Date(slot.endAt.getTime() + 10 * 60000);

  // 1) 학부모: 박도현 코치 4회권 — 완료 2회(피드백), 어제 레슨(출석 체크 대기)
  const pkg = await db.product.findFirstOrThrow({ where: { coachId: coach1.id, sessionsCount: 4 } });
  const s1 = await pastSlot(coach1.id, 9, "17:00", pkg.location);
  const s2 = await pastSlot(coach1.id, 5, "17:00", pkg.location);
  const s3 = await pastSlot(coach1.id, 1, "18:00", pkg.location);
  const order = await startCheckout({ userId: parent.id, productId: pkg.id, slotId: s1.id, studentId: child.id, agreed: true, utmSource: "instagram", utmCampaign: "launch_reels", now: new Date(s1.startAt.getTime() - 3 * DAY) });
  await confirmOrderPaid(order.id, { provider: "MOCK", providerKey: `mock_${order.id}`, amount: order.amount }, new Date(s1.startAt.getTime() - 3 * DAY));
  const pass = await db.pass.findUniqueOrThrow({ where: { orderId: order.id } });
  const b1 = await db.booking.findFirstOrThrow({ where: { passId: pass.id } });
  await markByCoach({ coachUserId: coach1.userId, bookingId: b1.id, result: "ATTENDED", feedback: "인사이드 패스 정확도 좋아짐. 왼발 첫 터치는 집에서 벽 패스 10분씩 연습해 오세요.", now: after(s1) });
  const b2 = await bookWithPass({ userId: parent.id, passId: pass.id, slotId: s2.id, now: before(s2) });
  await markByCoach({ coachUserId: coach1.userId, bookingId: b2.id, result: "ATTENDED", feedback: "왼발 슈팅 자세 교정. 디딤발 위치가 안정됐어요. 다음엔 원터치 슈팅 들어갑니다.", now: after(s2) });
  await bookWithPass({ userId: parent.id, passId: pass.id, slotId: s3.id, now: before(s3) });

  // 2) 성인 회원: 이준서 코치 1회권 — 노쇼 / 8회 패키지 — 환불 신청
  const adult = await db.user.create({ data: { email: "adult@kickup.kr", name: "오성인", phone: "01011112222", roles: "member", passwordHash: parent.passwordHash, utmSource: "instagram" } });
  const me = await db.student.create({ data: { guardianId: adult.id, name: "오성인", birthYear: 1994, notes: "조기축구 공격수" } });
  const single = await db.product.findFirstOrThrow({ where: { coachId: coach2.id, sessionsCount: 1 } });
  const s4 = await pastSlot(coach2.id, 4, "20:00", single.location);
  const o2 = await startCheckout({ userId: adult.id, productId: single.id, slotId: s4.id, studentId: me.id, agreed: true, utmSource: "instagram", now: before(s4) });
  await confirmOrderPaid(o2.id, { provider: "MOCK", providerKey: `mock_${o2.id}`, amount: o2.amount }, before(s4));
  const b4 = await db.booking.findFirstOrThrow({ where: { orderId: o2.id } });
  await markByCoach({ coachUserId: coach2.userId, bookingId: b4.id, result: "NO_SHOW", now: after(s4) });

  const eight = await db.product.findFirstOrThrow({ where: { coachId: coach2.id, sessionsCount: 8 } });
  const s5 = await pastSlot(coach2.id, 12, "19:00", eight.location);
  const o3 = await startCheckout({ userId: adult.id, productId: eight.id, slotId: s5.id, studentId: me.id, agreed: true, now: before(s5) });
  await confirmOrderPaid(o3.id, { provider: "MOCK", providerKey: `mock_${o3.id}`, amount: o3.amount }, before(s5));
  const b5 = await db.booking.findFirstOrThrow({ where: { orderId: o3.id } });
  await markByCoach({ coachUserId: coach2.userId, bookingId: b5.id, result: "ATTENDED", feedback: "슈팅 임팩트 좋습니다.", now: after(s5) });
  const pass3 = await db.pass.findUniqueOrThrow({ where: { orderId: o3.id } });
  await db.ticket.create({
    data: {
      userId: adult.id, category: "REFUND", title: `[환불 신청] ${eight.title}`, bookingId: pass3.id,
      messages: { create: { authorId: adult.id, body: "회사 일정으로 당분간 레슨이 어려워 환불 요청드립니다.\n\n— 자동 계산: 일부 사용 — 사용분 + 결제액 10% 공제 / 사용 1회 / 예상 환불액 248,000원" } },
    },
  });

  // 3) 문의: 답변 완료 1건
  await db.ticket.create({
    data: {
      userId: parent.id, category: "BOOKING", title: "우천 시 레슨은 어떻게 되나요?", status: "ANSWERED",
      messages: {
        create: [
          { authorId: parent.id, body: "토요일 오전 레슨인데 비 예보가 있어서요. 일정 변경이 가능한지 궁금합니다." },
          { authorId: admin.id, body: "안녕하세요, 킥업입니다. 호우특보 등 기상 악화 시에는 차감 없이 무료로 일정 변경해 드립니다. 레슨 전날 코치님과 확인 후 안내드릴게요." },
        ],
      },
    },
  });
}
