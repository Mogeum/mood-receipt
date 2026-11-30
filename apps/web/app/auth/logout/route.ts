import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

/** 쿠키 삭제는 httpOnly 라 서버만 할 수 있다 */
export async function POST(request: NextRequest) {
  (await cookies()).delete("token");

  // 303 — 기본값 307 은 메서드를 보존해서 /login 에 POST 가 간다
  return NextResponse.redirect(new URL("/login", request.url), { status: 303 });
}
