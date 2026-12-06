import { NextResponse, type NextRequest } from "next/server";

const MONTH = 60 * 60 * 24 * 30;

/**
 * 1) 광고 유입 추적: ?utm_source=instagram&utm_campaign=... → 30일 쿠키
 * 2) A/B 테스트 배정: 첫 방문 시 A/B 를 50:50 으로 정해 90일 쿠키(ku_ab)에 저장, 방문자 ID(ku_vid) 발급
 *    ?ab=A 또는 ?ab=B 로 강제 지정 가능(확인용) — 이 경우 실험 집계에서 제외(ku_abf=1)
 */
export function proxy(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const set: [string, string, number][] = [];

  const src = q.get("utm_source");
  if (src) set.push(["ku_utm", JSON.stringify({ s: src.slice(0, 50), c: (q.get("utm_campaign") ?? "").slice(0, 80) }), MONTH]);

  const forced = q.get("ab");
  if (forced === "A" || forced === "B") {
    set.push(["ku_ab", forced, MONTH * 3], ["ku_abf", "1", MONTH * 3]);
  } else if (!req.cookies.get("ku_ab")) {
    set.push(["ku_ab", Math.random() < 0.5 ? "A" : "B", MONTH * 3]);
  }
  if (!req.cookies.get("ku_vid")) set.push(["ku_vid", crypto.randomUUID(), MONTH * 12]);

  if (!set.length) return NextResponse.next();

  // 이번 요청의 서버 렌더링에서도 새 값을 바로 읽을 수 있도록 요청 쿠키에도 반영
  for (const [k, v] of set) req.cookies.set(k, v);
  const res = NextResponse.next({ request: { headers: req.headers } });
  for (const [k, v, age] of set) res.cookies.set(k, v, { maxAge: age, path: "/", sameSite: "lax" });
  return res;
}

export const config = { matcher: ["/((?!_next/|api/|favicon.ico|.*\\.(?:png|jpg|svg|ico|woff2?)$).*)"] };
