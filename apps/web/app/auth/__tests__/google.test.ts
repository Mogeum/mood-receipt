import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

// connection() 은 요청 스코프 안에서만 동작한다
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: () => Promise.resolve(),
}));

const { NextRequest } = await import("next/server");
const { GET } = await import("../google/route");

const req = () => new NextRequest("http://web.test/auth/google");

describe("GET /auth/google", () => {
  const origEnv = process.env.API_URL;

  beforeEach(() => {
    process.env.API_URL = "http://api.test";
  });
  afterEach(() => {
    process.env.API_URL = origEnv;
  });

  it("백엔드로 302 를 돌려준다", async () => {
    const res = await GET(req());

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("http://api.test/auth/google");
  });

  it("에러 응답: API_URL 이 없으면 로그인 화면에 원인을 알린다", async () => {
    delete process.env.API_URL;

    const res = await GET(req());

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe(
      "http://web.test/login?error=config",
    );
  });

  it("프록시 경로를 거치지 않는다", async () => {
    const res = await GET(req());

    // /api 를 타면 302 가 fetch 에 삼켜진다
    const location = res.headers.get("location") ?? "";
    expect(location).not.toContain("/api/");
    expect(location.startsWith("http://api.test")).toBe(true);
  });
});
