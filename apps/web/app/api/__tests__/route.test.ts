import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

/**
 * 프록시 Route Handler 테스트.
 * 필수 엣지케이스: 에러 응답 / 빈 데이터 / 권한 없음
 */
const mockCookieGet = vi.fn();
vi.mock("next/headers", () => ({
  cookies: () => Promise.resolve({ get: mockCookieGet }),
}));

const { NextRequest } = await import("next/server");
const { GET, POST } = await import("../[...path]/route");

// nextUrl 이 필요하므로 plain Request 가 아니라 NextRequest 를 쓴다
function req(url: string, method = "GET", body?: string) {
  return new NextRequest(url, { method, body });
}
const ctx = (path: string[]): { params: Promise<{ path: string[] }> } => ({
  params: Promise.resolve({ path }),
});

/**
 * fetch 에 넘어간 헤더를 읽는다.
 * HeadersInit 은 Headers | string[][] | Record 유니온이라 바로 인덱싱할 수 없다.
 * 핸들러는 객체 리터럴로 넘기므로 그 모양만 확인해서 좁힌다.
 */
function sentHeaders(init: RequestInit | undefined): Record<string, string> {
  const headers = init?.headers;
  if (headers === undefined) return {};
  if (headers instanceof Headers) return Object.fromEntries(headers.entries());
  if (Array.isArray(headers)) return Object.fromEntries(headers);
  return headers;
}

describe("프록시 Route Handler", () => {
  const origEnv = process.env.API_URL;

  beforeEach(() => {
    process.env.API_URL = "http://api.test";
    mockCookieGet.mockReset();
    vi.restoreAllMocks();
  });
  afterEach(() => {
    process.env.API_URL = origEnv;
  });

  it("권한 없음: 쿠키가 없으면 Authorization 헤더를 붙이지 않는다", async () => {
    mockCookieGet.mockReturnValue(undefined);
    const spy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("{}", { status: 401 }));

    const res = await GET(req("http://web.test/api/receipts"), ctx(["receipts"]));

    const h = sentHeaders(spy.mock.calls[0]![1]);
    expect(h.Authorization).toBeUndefined();
    expect(res.status).toBe(401); // 백엔드의 401 을 그대로 중계
  });

  it("쿠키의 토큰을 Bearer 헤더로 변환한다", async () => {
    mockCookieGet.mockReturnValue({ value: "jwt-abc" });
    const spy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response('{"id":1}', { status: 200 }));

    await GET(req("http://web.test/api/receipts"), ctx(["receipts"]));

    const h = sentHeaders(spy.mock.calls[0]![1]);
    expect(h.Authorization).toBe("Bearer jwt-abc");
  });

  it("빈 데이터: 204 는 body 를 파싱하지 않는다", async () => {
    mockCookieGet.mockReturnValue({ value: "t" });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 204 }),
    );

    const res = await GET(
      req("http://web.test/api/receipts/1"),
      ctx(["receipts", "1"]),
    );
    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
  });

  it("에러 응답: 백엔드가 죽으면 502 를 준다", async () => {
    mockCookieGet.mockReturnValue({ value: "t" });
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("ECONNREFUSED"));

    const res = await GET(req("http://web.test/api/receipts"), ctx(["receipts"]));
    expect(res.status).toBe(502);
  });

  it("에러 응답: API_URL 이 없으면 500 을 준다", async () => {
    delete process.env.API_URL;
    const res = await GET(req("http://web.test/api/receipts"), ctx(["receipts"]));
    expect(res.status).toBe(500);
  });

  it("쿼리스트링과 경로를 그대로 이어붙인다", async () => {
    mockCookieGet.mockReturnValue({ value: "t" });
    const spy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("[]", { status: 200 }));

    await GET(req("http://web.test/api/receipts?page=2"), ctx(["receipts"]));
    expect(spy.mock.calls[0]![0]).toBe("http://api.test/receipts?page=2");
  });

  it("POST 는 body 를 전달한다", async () => {
    mockCookieGet.mockReturnValue({ value: "t" });
    const spy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("{}", { status: 201 }));

    await POST(
      req("http://web.test/api/receipts", "POST", '{"title":"t"}'),
      ctx(["receipts"]),
    );
    expect(spy.mock.calls[0]![1]!.body).toBe('{"title":"t"}');
  });
});
