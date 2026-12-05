import { NextResponse, type NextRequest } from "next/server";

/** 광고 유입 추적: ?utm_source=instagram&utm_campaign=... 를 30일 쿠키로 저장 */
export function proxy(req: NextRequest) {
  const res = NextResponse.next();
  const src = req.nextUrl.searchParams.get("utm_source");
  if (src) {
    const camp = req.nextUrl.searchParams.get("utm_campaign") ?? "";
    res.cookies.set("ku_utm", JSON.stringify({ s: src.slice(0, 50), c: camp.slice(0, 80) }), { maxAge: 60 * 60 * 24 * 30, path: "/", sameSite: "lax" });
  }
  return res;
}

export const config = { matcher: ["/((?!_next/|api/|favicon.ico).*)"] };
