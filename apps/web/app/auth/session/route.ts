import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { TOKEN_COOKIE } from "@/app/_libs/auth/cookie";

/**
 * 이메일 로그인·가입이 받은 JWT 를 httpOnly 쿠키로 바꿔 심는다.
 *
 * 구글은 리다이렉트라 토큰이 URL 에 실려 오지만(`/auth/callback`),
 * 이메일은 본문으로 받을 수 있다 — 주소창과 히스토리에 토큰이 남지 않는다.
 */
export async function POST(request: NextRequest) {
  let token: unknown;
  try {
    const body: unknown = await request.json();
    token =
      typeof body === "object" && body !== null
        ? Reflect.get(body, "token")
        : undefined;
  } catch {
    return NextResponse.json({ message: "잘못된 요청입니다" }, { status: 400 });
  }

  if (typeof token !== "string" || token.length === 0) {
    return NextResponse.json({ message: "토큰이 없습니다" }, { status: 400 });
  }

  (await cookies()).set(TOKEN_COOKIE.name, token, TOKEN_COOKIE.options);

  return new NextResponse(null, { status: 204 });
}
