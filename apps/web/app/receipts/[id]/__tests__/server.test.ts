import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const cookieStore = { value: "test-token" as string | undefined };

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: () =>
    Promise.resolve({
      get: (name: string) =>
        name === "token" && cookieStore.value !== undefined
          ? { name, value: cookieStore.value }
          : undefined,
    }),
}));

const { fetchReceiptOnServer } = await import("../_server");

const row = (over: Record<string, unknown> = {}) => ({
  id: 7,
  title: "듄 파트2",
  viewedAt: "2026-11-30",
  place: "CGV 용산",
  author: "",
  rating: 4.5,
  review: "모래가 좋았다",
  imageUrl: null,
  isPublic: true,
  createdAt: "2026-11-30T12:00:00.000Z",
  category: { id: 2, slug: "movie", name: "영화", order: 1 },
  ...over,
});

const mockFetch = (body: unknown, status = 200) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve({
        ok: status >= 200 && status < 300,
        status,
        json: () => Promise.resolve(body),
      }),
    ),
  );

beforeEach(() => {
  cookieStore.value = "test-token";
  vi.stubEnv("API_URL", "http://api.test");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("fetchReceiptOnServer", () => {
  it("정상 응답을 영수증으로 준다", async () => {
    mockFetch(row());

    const result = await fetchReceiptOnServer(7);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.receipt.id).toBe(7);
    expect(result.receipt.title).toBe("듄 파트2");
  });

  it("토큰을 Authorization 헤더로 보낸다", async () => {
    mockFetch(row());
    await fetchReceiptOnServer(7);

    expect(fetch).toHaveBeenCalledWith(
      "http://api.test/receipts/7",
      expect.objectContaining({
        headers: { Authorization: "Bearer test-token" },
      }),
    );
  });

  describe("없음과 장애를 구분한다", () => {
    it("404 면 notFound", async () => {
      mockFetch(null, 404);
      expect(await fetchReceiptOnServer(7)).toEqual({
        ok: false,
        reason: "notFound",
      });
    });

    it("500 이면 error (notFound 가 아니다)", async () => {
      mockFetch(null, 500);
      expect(await fetchReceiptOnServer(7)).toEqual({
        ok: false,
        reason: "error",
      });
    });

    it("백엔드에 닿지 못하면 error", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(() => Promise.reject(new Error("ECONNREFUSED"))),
      );
      expect(await fetchReceiptOnServer(7)).toEqual({
        ok: false,
        reason: "error",
      });
    });
  });

  describe("권한 없음", () => {
    it("토큰이 없으면 요청하지 않는다", async () => {
      cookieStore.value = undefined;
      mockFetch(row());

      expect(await fetchReceiptOnServer(7)).toEqual({
        ok: false,
        reason: "error",
      });
      expect(fetch).not.toHaveBeenCalled();
    });

    it("401 이면 error", async () => {
      mockFetch(null, 401);
      expect(await fetchReceiptOnServer(7)).toEqual({
        ok: false,
        reason: "error",
      });
    });

    // 남의 영수증도 백엔드가 404 로 준다
    it("남의 영수증은 notFound 로 보인다", async () => {
      mockFetch({ message: "영수증을 찾을 수 없습니다" }, 404);
      expect(await fetchReceiptOnServer(9)).toEqual({
        ok: false,
        reason: "notFound",
      });
    });
  });

  describe("에러 응답", () => {
    it("API_URL 이 없으면 error", async () => {
      vi.stubEnv("API_URL", "");
      mockFetch(row());
      expect(await fetchReceiptOnServer(7)).toEqual({
        ok: false,
        reason: "error",
      });
    });

    it("모양이 깨진 응답은 error", async () => {
      mockFetch({ id: 7 });
      expect(await fetchReceiptOnServer(7)).toEqual({
        ok: false,
        reason: "error",
      });
    });

    it("모르는 카테고리 slug 면 error", async () => {
      mockFetch(row({ category: { id: 9, slug: "concert", name: "콘서트", order: 5 } }));
      expect(await fetchReceiptOnServer(7)).toEqual({
        ok: false,
        reason: "error",
      });
    });
  });
});
