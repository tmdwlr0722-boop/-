"use server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { attempt, int, str, UserError } from "@/lib/action-utils";
import { AGE_GROUPS, LEVELS, PRODUCT_KINDS, REGIONS } from "@/lib/constants";
import { syncCoachSlots } from "@/lib/services/slots";
import { markByCoach } from "@/lib/services/booking";

async function myCoach(next: string, approvedOnly = true) {
  const u = await requireUser(undefined, next);
  const c = await db.coachProfile.findUnique({ where: { userId: u.id } });
  if (!c) throw new UserError("코치 프로필이 없습니다.");
  // 승인 전(PENDING)에도 일정·상품을 미리 준비할 수 있다. 공개·예약은 승인 후에만 된다.
  if (approvedOnly && !["APPROVED", "PENDING"].includes(c.status)) throw new UserError("활동이 중지되었거나 반려된 코치 계정입니다. 고객센터로 문의해 주세요.");
  return { u, c };
}

const pick = (fd: FormData, key: string, allowed: readonly string[]) => fd.getAll(key).map(String).filter((v) => allowed.includes(v));

function profileFields(fd: FormData) {
  const regions = pick(fd, "regions", REGIONS);
  const ageGroups = pick(fd, "ageGroups", Object.keys(AGE_GROUPS));
  if (!regions.length) throw new UserError("활동 지역을 1개 이상 선택해 주세요.");
  if (!ageGroups.length) throw new UserError("레슨 가능 연령대를 1개 이상 선택해 주세요.");
  const topLevel = str(fd, "topLevel");
  if (!(topLevel in LEVELS)) throw new UserError("최고 경력 레벨을 선택해 주세요.");
  const taxType = str(fd, "taxType");
  if (!["INDIVIDUAL", "BUSINESS"].includes(taxType)) throw new UserError("정산 유형을 선택해 주세요.");
  return {
    headline: str(fd, "headline", { label: "한 줄 소개", max: 60 }),
    intro: str(fd, "intro", { label: "소개", max: 3000 }),
    topLevel,
    position: str(fd, "position", { label: "포지션", max: 20 }),
    regions: regions.join(","),
    ageGroups: ageGroups.join(","),
    videoUrl: str(fd, "videoUrl", { required: false, max: 300 }) || null,
    bankName: str(fd, "bankName", { label: "은행", max: 20 }),
    bankAccount: str(fd, "bankAccount", { label: "계좌번호", max: 30 }),
    bankHolder: str(fd, "bankHolder", { label: "예금주", max: 20 }),
    taxType,
  };
}

export async function applyCoachAction(fd: FormData) {
  const u = await requireUser(undefined, "/become-coach");
  await attempt("/become-coach", async () => {
    if (await db.coachProfile.findUnique({ where: { userId: u.id } })) throw new UserError("이미 코치 신청을 하셨습니다.");
    const fields = profileFields(fd);
    const ageGroups = fields.ageGroups.split(",");
    const consent = fd.get("checkConsent") === "on";
    if (ageGroups.some((a) => a !== "ADULT") && !consent) throw new UserError("미성년자 레슨을 하시려면 성범죄·아동학대 경력 조회에 동의해 주세요.");
    const team = str(fd, "team", { label: "소속팀", max: 50 });
    const level = str(fd, "careerLevel");
    if (!(level in LEVELS)) throw new UserError("경력 레벨을 선택해 주세요.");
    await db.coachProfile.create({
      data: {
        userId: u.id,
        ...fields,
        checkConsent: consent,
        careers: {
          create: {
            team,
            level,
            startYear: int(fd, "startYear", "시작 연도", 1970, 2100),
            endYear: fd.get("endYear") ? int(fd, "endYear", "종료 연도", 1970, 2100) : null,
            proofUrl: str(fd, "proofUrl", { label: "증빙 링크", max: 300 }),
          },
        },
      },
    });
    return "코치 신청이 접수되었습니다. 경력 검증 후 승인 결과를 알려드립니다.";
  });
}

export async function updateCoachProfileAction(fd: FormData) {
  await attempt("/coach/profile", async () => {
    const { c } = await myCoach("/coach/profile", false);
    await db.coachProfile.update({ where: { id: c.id }, data: profileFields(fd) });
    return "프로필을 저장했습니다.";
  });
}

export async function addCareerAction(fd: FormData) {
  await attempt("/coach/profile", async () => {
    const { c } = await myCoach("/coach/profile", false);
    const level = str(fd, "level");
    if (!(level in LEVELS)) throw new UserError("경력 레벨을 선택해 주세요.");
    await db.career.create({
      data: {
        coachId: c.id,
        team: str(fd, "team", { label: "소속팀", max: 50 }),
        level,
        startYear: int(fd, "startYear", "시작 연도", 1970, 2100),
        endYear: fd.get("endYear") ? int(fd, "endYear", "종료 연도", 1970, 2100) : null,
        proofUrl: str(fd, "proofUrl", { required: false, max: 300 }) || null,
      },
    });
    return "경력을 추가했습니다. 운영팀 검증 후 '검증됨'으로 표시됩니다.";
  });
}

export async function addRuleAction(fd: FormData) {
  await attempt("/coach/schedule", async () => {
    const { c } = await myCoach("/coach/schedule");
    const weekdays = fd.getAll("weekday").map(Number).filter((n) => n >= 0 && n <= 6);
    if (!weekdays.length) throw new UserError("요일을 선택해 주세요.");
    const startTime = str(fd, "startTime", { label: "시작 시각" });
    const endTime = str(fd, "endTime", { label: "종료 시각" });
    if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime) || startTime >= endTime) throw new UserError("시간을 확인해 주세요.");
    const slotMin = int(fd, "slotMin", "레슨 단위", 30, 180);
    const capacity = int(fd, "capacity", "정원", 1, 10);
    const location = str(fd, "location", { label: "장소", max: 100 });
    await db.availabilityRule.createMany({ data: weekdays.map((weekday) => ({ coachId: c.id, weekday, startTime, endTime, slotMin, capacity, location })) });
    await syncCoachSlots(c.id);
    return "가능 시간을 추가했습니다. 앞으로 4주 예약 슬롯이 열렸습니다.";
  });
}

export async function deleteRuleAction(fd: FormData) {
  await attempt("/coach/schedule", async () => {
    const { c } = await myCoach("/coach/schedule");
    await db.availabilityRule.deleteMany({ where: { id: str(fd, "ruleId"), coachId: c.id } });
    await syncCoachSlots(c.id);
    return "삭제했습니다. 이미 예약된 시간은 유지됩니다.";
  });
}

export async function toggleSlotBlockAction(fd: FormData) {
  await attempt("/coach/schedule", async () => {
    const { c } = await myCoach("/coach/schedule");
    const slot = await db.timeSlot.findFirst({ where: { id: str(fd, "slotId"), coachId: c.id } });
    if (!slot) throw new UserError("시간을 찾을 수 없습니다.");
    await db.timeSlot.update({ where: { id: slot.id }, data: { blocked: !slot.blocked } });
    return slot.blocked ? "예약을 다시 열었습니다." : "해당 시간 신규 예약을 막았습니다. (기존 예약은 유지)";
  });
}

export async function addProductAction(fd: FormData) {
  await attempt("/coach/products", async () => {
    const { c } = await myCoach("/coach/products");
    const kind = str(fd, "kind");
    if (!(kind in PRODUCT_KINDS)) throw new UserError("레슨 종류를 선택해 주세요.");
    const sessionsCount = int(fd, "sessionsCount", "횟수", 1, 50);
    await db.product.create({
      data: {
        coachId: c.id,
        title: str(fd, "title", { label: "상품명", max: 50 }),
        kind,
        durationMin: int(fd, "durationMin", "레슨 시간", 30, 180),
        sessionsCount,
        price: int(fd, "price", "가격", 1000, 10_000_000),
        maxPeople: kind === "GROUP" ? int(fd, "maxPeople", "최대 인원", 2, 10) : 1,
        validDays: Math.max(int(fd, "validDays", "유효기간", 7, 365), sessionsCount * 7),
        location: str(fd, "location", { label: "장소", max: 100 }),
      },
    });
    return "상품을 등록했습니다.";
  });
}

export async function toggleProductAction(fd: FormData) {
  await attempt("/coach/products", async () => {
    const { c } = await myCoach("/coach/products");
    const p = await db.product.findFirst({ where: { id: str(fd, "productId"), coachId: c.id } });
    if (!p) throw new UserError("상품을 찾을 수 없습니다.");
    await db.product.update({ where: { id: p.id }, data: { active: !p.active } });
    return p.active ? "판매를 중지했습니다." : "판매를 시작했습니다.";
  });
}

export async function markBookingAction(fd: FormData) {
  await attempt("/coach", async () => {
    const { u } = await myCoach("/coach");
    const result = str(fd, "result") as "ATTENDED" | "NO_SHOW" | "COACH_CANCEL";
    if (!["ATTENDED", "NO_SHOW", "COACH_CANCEL"].includes(result)) throw new UserError("잘못된 요청입니다.");
    await markByCoach({ coachUserId: u.id, bookingId: str(fd, "bookingId"), result, feedback: str(fd, "feedback", { required: false, max: 1000 }) });
    return { ATTENDED: "출석 처리했습니다.", NO_SHOW: "노쇼로 처리했습니다.", COACH_CANCEL: "레슨을 취소했습니다. 수강생에게 알림이 발송됩니다." }[result];
  });
}
