import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

/**
 * 백엔드가 쿼리로 넘긴 JWT 를 httpOnly 쿠키로 바꿔 심는다.
 * 백엔드가 직접 심을 수 없다 — api 와 web 은 서로 다른 사이트다.
 */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");

  if (!token) {
    return NextResponse.redirect(new URL("/login?error=no_token", request.url));
  }

  (await cookies()).set("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // JWT_EXPIRES_IN 과 맞춘다
  });

  return NextResponse.redirect(new URL("/notes", request.url));
}
