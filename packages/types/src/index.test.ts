import { describe, expect, it } from "vitest";
import {
  isValidPeriod,
  isValidRating,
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
