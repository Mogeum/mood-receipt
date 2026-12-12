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

const { fetchMyReceiptsOnServer } = await import("../_server");

const row = (over: Record<string, unknown> = {}) => ({
  id: 1,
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

/** fetch 를 주어진 응답으로 바꾼다 */
const mockFetch = (body: unknown, ok = true, status = 200) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve({ ok, status, json: () => Promise.resolve(body) }),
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

describe("fetchMyReceiptsOnServer", () => {
  it("정상 응답을 영수증 배열로 준다", async () => {
    mockFetch([row({ id: 1 }), row({ id: 2 })]);

    const result = await fetchMyReceiptsOnServer();

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.receipts).toHaveLength(2);
    expect(result.receipts[0].title).toBe("듄 파트2");
  });

  it("빈 데이터: 영수증이 0장이어도 성공이다", async () => {
    mockFetch([]);

    const result = await fetchMyReceiptsOnServer();

    // 빈 배열은 실패가 아니다 — 빈 상태 화면을 띄워야 한다
    expect(result).toEqual({ ok: true, receipts: [] });
  });

  it("토큰을 Authorization 헤더로 보낸다", async () => {
    mockFetch([]);

    await fetchMyReceiptsOnServer();

    expect(fetch).toHaveBeenCalledWith(
      "http://api.test/receipts",
      expect.objectContaining({
        headers: { Authorization: "Bearer test-token" },
      }),
    );
  });

  describe("권한 없음", () => {
    it("쿠키에 토큰이 없으면 요청하지 않고 실패를 준다", async () => {
      cookieStore.value = undefined;
      mockFetch([]);

      const result = await fetchMyReceiptsOnServer();

      expect(result).toEqual({ ok: false });
      expect(fetch).not.toHaveBeenCalled();
    });

    it("401 이면 실패를 준다 (빈 목록이 아니다)", async () => {
      mockFetch(null, false, 401);

      const result = await fetchMyReceiptsOnServer();

      expect(result).toEqual({ ok: false });
    });
  });

  describe("에러 응답", () => {
    it("500 이면 실패를 준다", async () => {
      mockFetch(null, false, 500);
      expect(await fetchMyReceiptsOnServer()).toEqual({ ok: false });
    });

    it("백엔드에 닿지 못하면 실패를 준다", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(() => Promise.reject(new Error("ECONNREFUSED"))),
      );
      expect(await fetchMyReceiptsOnServer()).toEqual({ ok: false });
    });

    it("API_URL 이 없으면 실패를 준다", async () => {
      vi.stubEnv("API_URL", "");
      mockFetch([]);
      expect(await fetchMyReceiptsOnServer()).toEqual({ ok: false });
    });

    it("배열이 아닌 응답은 실패를 준다", async () => {
      mockFetch({ message: "Unauthorized" });
      expect(await fetchMyReceiptsOnServer()).toEqual({ ok: false });
    });
  });

  describe("모양이 깨진 행은 버린다 — 백엔드 응답을 믿지 않는다", () => {
    it("필수 항목이 빠진 행을 걸러낸다", async () => {
      mockFetch([row({ id: 1 }), { id: 2 }, row({ id: 3 })]);

      const result = await fetchMyReceiptsOnServer();

      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.receipts.map((r) => r.id)).toEqual([1, 3]);
    });

    it("모르는 카테고리 slug 를 가진 행을 걸러낸다", async () => {
      mockFetch([
        row({ id: 1 }),
        row({ id: 2, category: { id: 9, slug: "concert", name: "콘서트", order: 5 } }),
      ]);

      const result = await fetchMyReceiptsOnServer();

      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.receipts.map((r) => r.id)).toEqual([1]);
    });

    it("장소·이미지는 null 을 허용한다", async () => {
      mockFetch([row({ place: null, imageUrl: null })]);

      const result = await fetchMyReceiptsOnServer();

      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.receipts[0].place).toBeNull();
    });

    it("카테고리 전용 필드를 읽는다 (기간·메뉴)", async () => {
      mockFetch([
        row({ id: 1, endedAt: "2026-12-01" }),
        row({
          id: 2,
          endedAt: null,
          author: "한강",
          menuItems: [{ id: 9, name: "아메리카노", quantity: 2 }],
        }),
      ]);

      const result = await fetchMyReceiptsOnServer();

      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.receipts[0].endedAt).toBe("2026-12-01");
      expect(result.receipts[1].author).toBe("한강");
      expect(result.receipts[1].menuItems).toEqual([
        { id: 9, name: "아메리카노", quantity: 2 },
      ]);
    });

    // 전용 필드는 모든 영수증에 있지 않다. 키가 없는 응답도 받아야 한다
    it("빈 데이터: 기간 키가 없으면 null, 품목 키가 없으면 빈 배열", async () => {
      mockFetch([row()]);

      const result = await fetchMyReceiptsOnServer();

      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.receipts[0].endedAt).toBeNull();
      expect(result.receipts[0].menuItems).toEqual([]);
    });

    it("기간·저자·품목의 타입이 틀린 행은 걸러낸다", async () => {
      mockFetch([
        row({ id: 1 }),
        row({ id: 2, endedAt: 20261201 }),
        row({ id: 3, author: 123 }),
        row({ id: 5, menuItems: "아메리카노" }),
        row({ id: 6, menuItems: [{ id: 1, name: "라떼" }] }),
        row({ id: 4 }),
      ]);

      const result = await fetchMyReceiptsOnServer();

      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.receipts.map((r) => r.id)).toEqual([1, 4]);
    });

    it("카페 카테고리를 받아들인다", async () => {
      mockFetch([
        row({ category: { id: 6, slug: "cafe", name: "카페", order: 5 } }),
      ]);

      const result = await fetchMyReceiptsOnServer();

      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.receipts[0].category.slug).toBe("cafe");
    });

    it("전부 깨진 응답이면 빈 성공이 된다", async () => {
      mockFetch([{ id: 1 }, { nope: true }]);

      // 서버는 응답했으므로 실패가 아니다. 그릴 것이 없을 뿐이다
      expect(await fetchMyReceiptsOnServer()).toEqual({ ok: true, receipts: [] });
    });
  });
});
