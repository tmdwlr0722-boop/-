/** 개발용 샘플 데이터. 실행: npm run db:seed  (모든 계정 비밀번호: kickup1234) */
import bcrypt from "bcryptjs";
import { db } from "../src/lib/db";
import { syncCoachSlots } from "../src/lib/services/slots";

async function main() {
  if (await db.user.count()) {
    console.log("이미 데이터가 있어 건너뜁니다.");
    return;
  }
  const passwordHash = await bcrypt.hash("kickup1234", 10);
  const user = (email: string, name: string, roles: string) => db.user.create({ data: { email, name, phone: "01000000000", roles, passwordHash } });

  await user("admin@kickup.kr", "운영자", "member,admin");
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
  console.log("샘플 데이터 생성 완료. 비밀번호: kickup1234");
}

main().finally(() => db.$disconnect());
