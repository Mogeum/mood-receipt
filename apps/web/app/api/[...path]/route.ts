import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

/**
 * 쿠키 → Authorization 헤더 번역기.
 *
 * JWT는 httpOnly 쿠키라 브라우저 JS가 읽을 수 없다.
 * 그래서 클라이언트(httpClient)는 백엔드를 직접 부르지 않고 이 핸들러를 부르고,
 * 서버인 이 핸들러가 쿠키에서 토큰을 꺼내 Bearer 헤더로 바꿔 백엔드에 전달한다.
 *
 *   브라우저 ──→ /api/receipts (여기) ──→ API_URL/receipts + Authorization: Bearer ...
 *
 * 이 구조를 쓰는 이유 (docs/features/00-deploy-baseline.md):
 * *.vercel.app 과 *.onrender.com 은 브라우저가 다른 사이트로 취급해
 * SameSite=Lax 쿠키가 전달되지 않는다. 동일 출처 프록시를 거치면 해결된다.
 */
async function handler(
  request: NextRequest,
  ctx: { params: Promise<{ path: string[] }> },
) {
  const apiUrl = process.env.API_URL;
  if (!apiUrl) {
    // 환경변수 누락을 500 으로 분명히 드러낸다. 조용히 실패하지 않는다.
    return NextResponse.json(
      { message: "API_URL 환경변수가 설정되지 않았습니다" },
      { status: 500 },
    );
  }

  const { path } = await ctx.params; // ["receipts"] 또는 ["receipts", "1"]
  const token = (await cookies()).get("token")?.value;

  // 쿼리스트링은 그대로 이어붙인다 (?page=1&size=20)
  const url = `${apiUrl}/${path.join("/")}${request.nextUrl.search}`;

  // GET/HEAD 에는 body 가 없다. 있으면 fetch 가 에러를 던진다.
  const hasBody = request.method !== "GET" && request.method !== "HEAD";

  let upstream: Response;
  try {
    upstream = await fetch(url, {
      method: request.method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: hasBody ? await request.text() : undefined,
      cache: "no-store",
    });
  } catch {
    // Render Free 는 15분 무요청 시 슬립한다. 첫 요청이 타임아웃될 수 있다.
    return NextResponse.json(
      { message: "백엔드에 연결할 수 없습니다" },
      { status: 502 },
    );
  }

  // 백엔드 응답을 상태코드까지 그대로 중계.
  // 204 No Content 등은 body 가 없으므로 json 파싱하지 않는다.
  const text = await upstream.text();
  if (!text) {
    return new NextResponse(null, { status: upstream.status });
  }

  return new NextResponse(text, {
    status: upstream.status,
    headers: {
      "Content-Type":
        upstream.headers.get("content-type") ?? "application/json",
    },
  });
}

export {
  handler as GET,
  handler as POST,
  handler as PUT,
  handler as PATCH,
  handler as DELETE,
};
