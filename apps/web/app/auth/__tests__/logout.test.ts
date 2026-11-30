import { describe, expect, it, vi, beforeEach } from "vitest";

const mockCookieDelete = vi.fn();
vi.mock("next/headers", () => ({
  cookies: () => Promise.resolve({ delete: mockCookieDelete }),
}));

const { NextRequest } = await import("next/server");
const { POST } = await import("../logout/route");

describe("POST /auth/logout", () => {
  beforeEach(() => {
    mockCookieDelete.mockReset();
  });

  it("쿠키를 지우고 303 으로 로그인 화면에 보낸다", async () => {
    const res = await POST(
      new NextRequest("http://web.test/auth/logout", { method: "POST" }),
    );

    expect(mockCookieDelete).toHaveBeenCalledWith("token");

    // 307 이면 /login 에 POST 가 가서 405 가 된다
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("http://web.test/login");
  });
});
