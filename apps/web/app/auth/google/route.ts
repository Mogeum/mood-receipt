import { connection, NextResponse, type NextRequest } from "next/server";

/**
 * 구글 로그인 시작. 프록시(/api)를 쓰지 않는다 —
 * 프록시는 fetch 로 중계해서 302 를 서버가 따라가버린다.
 */
export async function GET(request: NextRequest) {
  // 없으면 빌드 시점 API_URL 이 Location 에 박힌다
  await connection();

  const apiUrl = process.env.API_URL;

  if (!apiUrl) {
    return NextResponse.redirect(new URL("/login?error=config", request.url), {
      status: 302,
    });
  }

  return NextResponse.redirect(`${apiUrl}/auth/google`, { status: 302 });
}
