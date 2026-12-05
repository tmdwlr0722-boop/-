export const BRAND = "킥업";
export const BRAND_EN = "KickUp";

/** 청주 1차 서비스 지역 */
export const REGIONS = ["상당구", "서원구", "흥덕구", "청원구", "오창", "오송"] as const;

export const AGE_GROUPS: Record<string, string> = { KIDS: "유소년(초등)", TEEN: "청소년(중·고)", ADULT: "성인" };
export const LEVELS: Record<string, string> = { PRO: "프로 출신", UNIV: "대학 출신", HIGH: "고교 엘리트 출신", YOUTH: "유소년" };
export const PRODUCT_KINDS: Record<string, string> = { PRIVATE: "1:1 개인레슨", GROUP: "소그룹 레슨" };

export const BOOKING_STATUS: Record<string, string> = {
  HELD: "결제 대기",
  CONFIRMED: "예약 확정",
  CANCELLED: "취소(차감 없음)",
  LATE_CANCELLED: "당일 취소(1회 차감)",
  COMPLETED: "레슨 완료",
  NO_SHOW: "노쇼(1회 차감)",
  COACH_CANCELLED: "코치 취소",
  EXPIRED: "결제 시간 초과",
};

/** 회차를 사용한 것으로 보는 예약 상태 (코치 정산 대상) */
export const CONSUMED_STATUSES = ["COMPLETED", "NO_SHOW", "LATE_CANCELLED"] as const;
/** 슬롯 자리를 점유하는 상태 */
export const OCCUPYING_STATUSES = ["HELD", "CONFIRMED"] as const;

export const TICKET_CATEGORIES: Record<string, string> = {
  BOOKING: "예약 변경",
  REFUND: "환불",
  NO_SHOW: "노쇼 신고",
  COACH_REPORT: "코치 신고",
  PAYMENT: "결제 오류",
  SETTLEMENT: "정산 문의",
  DISPUTE: "레슨 이의제기",
  ETC: "기타",
};

export const HOLD_MINUTES = 10;
export const DISPUTE_WINDOW_HOURS = 48;
export const DEFAULT_FEE_RATE = 0.1;
