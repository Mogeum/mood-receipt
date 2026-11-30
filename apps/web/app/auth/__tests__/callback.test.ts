import { describe, expect, it, vi, beforeEach } from "vitest";

const mockCookieSet = vi.fn();
vi.mock("next/headers", () => ({
  cookies: () => Promise.resolve({ set: mockCookieSet }),
}));

const { NextRequest } = await import("next/server");
const { GET } = await import("../callback/route");

const req = (url: string) => new NextRequest(url);

describe("GET /auth/callback", () => {
  beforeEach(() => {
    mockCookieSet.mockReset();
  });

  it("토큰을 httpOnly 쿠키로 심고 /notes 로 보낸다", async () => {
    const res = await GET(req("http://web.test/auth/callback?token=jwt.abc"));

    expect(mockCookieSet).toHaveBeenCalledOnce();
    const [name, value, options] = mockCookieSet.mock.calls[0]!;
    expect(name).toBe("token");
    expect(value).toBe("jwt.abc");
    expect(options).toMatchObject({
      httpOnly: true, // JS 가 읽으면 XSS 로 털린다
      sameSite: "lax",
      path: "/",
    });
    expect(res.headers.get("location")).toBe("http://web.test/notes");
  });

  it("빈 데이터: token 이 없으면 쿠키를 심지 않는다", async () => {
    const res = await GET(req("http://web.test/auth/callback"));

    expect(mockCookieSet).not.toHaveBeenCalled();
    expect(res.headers.get("location")).toBe(
      "http://web.test/login?error=no_token",
    );
  });

  it("빈 데이터: token= 가 빈 문자열이어도 심지 않는다", async () => {
    const res = await GET(req("http://web.test/auth/callback?token="));

    expect(mockCookieSet).not.toHaveBeenCalled();
    expect(res.headers.get("location")).toContain("error=no_token");
  });

  it("쿠키 수명이 JWT 만료(7일)와 같다", async () => {
    await GET(req("http://web.test/auth/callback?token=jwt.abc"));

    const options = mockCookieSet.mock.calls[0]![2];
    expect(options.maxAge).toBe(60 * 60 * 24 * 7);
  });
});
