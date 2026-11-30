import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

// server-only 은 react-server 조건이 아니면 import 시 에러를 던진다
vi.mock("server-only", () => ({}));

const mockCookieGet = vi.fn();
vi.mock("next/headers", () => ({
  cookies: () => Promise.resolve({ get: mockCookieGet }),
}));

// redirect() 는 실제로 NEXT_REDIRECT 를 던진다. 호출 여부와 경로만 확인한다.
const mockRedirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
vi.mock("next/navigation", () => ({
  redirect: (url: string) => mockRedirect(url),
}));

const { getCurrentUser, requireUser } = await import("../session");

const USER = { id: 1, email: "a@b.com", name: "모검", avatarUrl: null };

const mockFetch = (body: unknown, status = 200) =>
  vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe("getCurrentUser", () => {
  const origEnv = process.env.API_URL;

  beforeEach(() => {
    process.env.API_URL = "http://api.test";
    mockCookieGet.mockReset();
    vi.restoreAllMocks();
  });
  afterEach(() => {
    process.env.API_URL = origEnv;
  });

  it("권한 없음: 쿠키가 없으면 백엔드를 부르지 않고 null", async () => {
    mockCookieGet.mockReturnValue(undefined);
    const spy = mockFetch(USER);

    expect(await getCurrentUser()).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it("권한 없음: 토큰이 만료(401)면 null", async () => {
    mockCookieGet.mockReturnValue({ value: "expired" });
    mockFetch({ message: "Unauthorized" }, 401);

    expect(await getCurrentUser()).toBeNull();
  });

  it("정상: 쿠키를 Bearer 헤더로 바꿔 보내고 User 를 돌려준다", async () => {
    mockCookieGet.mockReturnValue({ value: "good" });
    const spy = mockFetch(USER);

    expect(await getCurrentUser()).toEqual(USER);

    const init = spy.mock.calls[0]?.[1];
    expect(init?.headers).toMatchObject({ Authorization: "Bearer good" });
    expect(init?.cache).toBe("no-store");
  });

  it("에러 응답: 백엔드에 닿지 못하면 던지지 않고 null", async () => {
    mockCookieGet.mockReturnValue({ value: "good" });
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("ECONNREFUSED"));

    await expect(getCurrentUser()).resolves.toBeNull();
  });

  it("빈 데이터: 응답 본문이 {} 면 null", async () => {
    mockCookieGet.mockReturnValue({ value: "good" });
    mockFetch({});

    expect(await getCurrentUser()).toBeNull();
  });

  it("에러 응답: 필드 타입이 어긋나면 null", async () => {
    mockCookieGet.mockReturnValue({ value: "good" });
    mockFetch({ ...USER, id: "1" });

    expect(await getCurrentUser()).toBeNull();
  });

  it("avatarUrl 은 string 과 null 을 모두 받는다", async () => {
    mockCookieGet.mockReturnValue({ value: "good" });
    mockFetch({ ...USER, avatarUrl: "http://img.test/a.png" });

    expect(await getCurrentUser()).toMatchObject({
      avatarUrl: "http://img.test/a.png",
    });
  });

  it("설정 누락: API_URL 이 없으면 null", async () => {
    delete process.env.API_URL;
    mockCookieGet.mockReturnValue({ value: "good" });

    expect(await getCurrentUser()).toBeNull();
  });
});

describe("requireUser", () => {
  const origEnv = process.env.API_URL;

  beforeEach(() => {
    process.env.API_URL = "http://api.test";
    mockCookieGet.mockReset();
    mockRedirect.mockClear();
    vi.restoreAllMocks();
  });
  afterEach(() => {
    process.env.API_URL = origEnv;
  });

  it("권한 없음: 쿠키가 없으면 /login 으로 보낸다", async () => {
    mockCookieGet.mockReturnValue(undefined);

    await expect(requireUser()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(mockRedirect).toHaveBeenCalledWith("/login");
  });

  it("권한 없음: 토큰이 만료(401)면 /login 으로 보낸다", async () => {
    mockCookieGet.mockReturnValue({ value: "expired" });
    mockFetch({ message: "Unauthorized" }, 401);

    await expect(requireUser()).rejects.toThrow("NEXT_REDIRECT:/login");
  });

  it("에러 응답: 백엔드가 죽어도 500 이 아니라 /login 으로 보낸다", async () => {
    mockCookieGet.mockReturnValue({ value: "good" });
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("ECONNREFUSED"));

    await expect(requireUser()).rejects.toThrow("NEXT_REDIRECT:/login");
  });

  it("정상: 유효한 토큰이면 User 를 돌려주고 redirect 하지 않는다", async () => {
    mockCookieGet.mockReturnValue({ value: "good" });
    mockFetch(USER);

    expect(await requireUser()).toEqual(USER);
    expect(mockRedirect).not.toHaveBeenCalled();
  });
});
