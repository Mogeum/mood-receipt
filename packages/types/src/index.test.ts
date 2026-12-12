import { describe, expect, it } from "vitest";
import {
  CATEGORY_NAMES,
  CATEGORY_NAME_LIST,
  MAX_MENU_QUANTITY,
  isValidAuthor,
  isValidMenuItem,
  isValidPeriod,
  isValidRating,
  usesAuthor,
  usesMenu,
  usesPeriod,
} from "./index";

describe("isValidRating — 별점 0.5 단위 0~5", () => {
  it.each([0, 0.5, 1, 2.5, 4.5, 5])("%s 는 통과", (r) => {
    expect(isValidRating(r)).toBe(true);
  });

  // 0.5 단위가 아닌 값
  it.each([4.23, 0.1, 3.33, 1.75])("%s 는 거부 (0.5 단위 아님)", (r) => {
    expect(isValidRating(r)).toBe(false);
  });

  // 범위 밖
  it.each([-0.5, -1, 5.5, 10])("%s 는 거부 (범위 밖)", (r) => {
    expect(isValidRating(r)).toBe(false);
  });
});

describe("isValidPeriod — 기간 역순 차단", () => {
  it("종료일이 없으면 통과 (기존 영수증 전부 해당)", () => {
    expect(isValidPeriod("2026-12-01")).toBe(true);
    expect(isValidPeriod("2026-12-01", null)).toBe(true);
    expect(isValidPeriod("2026-12-01", "")).toBe(true);
  });

  it("시작일보다 뒤면 통과", () => {
    expect(isValidPeriod("2026-11-20", "2026-12-01")).toBe(true);
  });

  // 하루에 다 읽은 책도 기간으로 적을 수 있다
  it("같은 날이면 통과", () => {
    expect(isValidPeriod("2026-12-01", "2026-12-01")).toBe(true);
  });

  it("시작일보다 앞서면 거부", () => {
    expect(isValidPeriod("2026-12-10", "2026-12-01")).toBe(false);
  });

  // 사전순 비교가 날짜순과 어긋나지 않는지 — 해·달 경계
  it.each([
    ["2026-12-25", "2027-01-03", true],
    ["2027-01-03", "2026-12-25", false],
    ["2026-02-27", "2026-03-02", true],
    ["2026-03-02", "2026-02-27", false],
    ["2026-01-09", "2026-01-10", true],
  ])("%s ~ %s → %s", (from, to, expected) => {
    expect(isValidPeriod(from, to)).toBe(expected);
  });
});

describe("카테고리 전용 필드", () => {
  it("기간은 책만 쓴다", () => {
    expect(usesPeriod("book")).toBe(true);
    for (const slug of ["movie", "exhibition", "performance", "cafe"] as const) {
      expect(usesPeriod(slug)).toBe(false);
    }
  });

  it("메뉴는 카페만 쓴다", () => {
    expect(usesMenu("cafe")).toBe(true);
    for (const slug of ["movie", "exhibition", "book", "performance"] as const) {
      expect(usesMenu(slug)).toBe(false);
    }
  });
});

describe("isValidAuthor — 책 저자", () => {
  it("채워져 있으면 통과", () => {
    expect(isValidAuthor("한강")).toBe(true);
    expect(isValidAuthor("Daphne du Maurier")).toBe(true);
  });

  // 공백만 넣어 필수를 우회하지 못하게 한다
  it.each(["", "   ", "\t", "\n"])("%j 는 거부 (공백만)", (a) => {
    expect(isValidAuthor(a)).toBe(false);
  });

  it("빈 데이터: null·undefined 는 거부", () => {
    expect(isValidAuthor(null)).toBe(false);
    expect(isValidAuthor(undefined)).toBe(false);
    expect(isValidAuthor()).toBe(false);
  });
});

describe("usesAuthor — 저자를 쓰는 카테고리", () => {
  it("책만 쓴다", () => {
    expect(usesAuthor("book")).toBe(true);
    for (const slug of ["movie", "exhibition", "performance", "cafe"] as const) {
      expect(usesAuthor(slug)).toBe(false);
    }
  });
});

describe("isValidMenuItem — 품목 한 줄", () => {
  const item = (over: Partial<{ name: string; quantity: number }> = {}) => ({
    name: "아메리카노",
    quantity: 1,
    ...over,
  });

  it("이름이 있고 수량이 1 이상이면 통과", () => {
    expect(isValidMenuItem(item())).toBe(true);
    expect(isValidMenuItem(item({ quantity: MAX_MENU_QUANTITY }))).toBe(true);
  });

  it.each(["", "  "])("이름이 %j 면 거부", (name) => {
    expect(isValidMenuItem(item({ name }))).toBe(false);
  });

  // DB CHECK (quantity >= 1) 와 같은 규칙
  it.each([0, -1, -99])("수량 %s 는 거부", (quantity) => {
    expect(isValidMenuItem(item({ quantity }))).toBe(false);
  });

  it("수량이 정수가 아니면 거부", () => {
    expect(isValidMenuItem(item({ quantity: 1.5 }))).toBe(false);
    expect(isValidMenuItem(item({ quantity: Number.NaN }))).toBe(false);
  });

  it("수량 상한을 넘으면 거부", () => {
    expect(isValidMenuItem(item({ quantity: MAX_MENU_QUANTITY + 1 }))).toBe(
      false,
    );
  });

  it("이름이 너무 길면 거부", () => {
    expect(isValidMenuItem(item({ name: "가".repeat(101) }))).toBe(false);
  });
});

describe("CATEGORY_NAMES — 안내문에 쓰는 한글 이름", () => {
  /**
   * 카테고리를 더하면 여기서 잡혀야 한다.
   * 실제로 카페를 추가했을 때 등록 화면 안내문에서 빠진 것을 몰랐다 —
   * 하드코딩된 "영화, 전시, 책, 공연" 이 그대로 남아 있었다.
   */
  it("모든 slug 에 이름이 있다", () => {
    for (const slug of [
      "movie",
      "exhibition",
      "book",
      "performance",
      "cafe",
    ] as const) {
      expect(CATEGORY_NAMES[slug]).toBeTruthy();
    }
  });

  it("나열 목록이 slug 수와 같고 빠진 것이 없다", () => {
    const all = Object.values(CATEGORY_NAMES);
    expect(CATEGORY_NAME_LIST).toHaveLength(all.length);
    for (const name of all) {
      expect(CATEGORY_NAME_LIST).toContain(name);
    }
  });

  it("카페가 들어 있다", () => {
    expect(CATEGORY_NAME_LIST).toContain("카페");
  });
});
