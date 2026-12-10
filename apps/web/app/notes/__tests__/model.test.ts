import { describe, expect, it } from "vitest";
import type { Receipt } from "@mood-receipt/types";
import {
  categoryLabel,
  formatViewedAt,
  isEmpty,
  placeLabel,
  receiptNo,
  reviewQuote,
  starWidth,
} from "../_model";

const receipt = (over: Partial<Receipt> = {}): Receipt => ({
  id: 1,
  title: "듄 파트2",
  viewedAt: "2026-11-30",
  endedAt: null,
  menu: null,
  place: "CGV 용산",
  rating: 4.5,
  review: "모래가 좋았다",
  imageUrl: null,
  isPublic: true,
  createdAt: "2026-11-30T12:00:00.000Z",
  category: { id: 2, slug: "movie", name: "영화", order: 1 },
  ...over,
});

describe("categoryLabel", () => {
  it("slug 를 영문 표기로 바꾼다", () => {
    expect(categoryLabel("movie")).toBe("MOVIE");
    expect(categoryLabel("exhibition")).toBe("EXHIBITION");
    expect(categoryLabel("book")).toBe("BOOK");
    expect(categoryLabel("performance")).toBe("PERFORMANCE");
  });
});

describe("formatViewedAt", () => {
  it("YYYY.MM.DD (요일) 로 만든다", () => {
    // 2026-12-01 은 화요일
    expect(formatViewedAt("2026-12-01")).toBe("2026.12.01 (화)");
  });

  // new Date("2026-12-01") 은 UTC 자정이라 한국(UTC+9)에서 11월 30일로 읽힌다
  it("월초 날짜가 하루 밀리지 않는다 (UTC 파싱 금지)", () => {
    expect(formatViewedAt("2026-01-01")).toBe("2026.01.01 (목)");
  });

  it("0 으로 채운 자리를 그대로 유지한다", () => {
    expect(formatViewedAt("2026-03-05")).toContain("2026.03.05");
  });

  it("모양이 다른 값은 건드리지 않고 그대로 돌려준다", () => {
    expect(formatViewedAt("")).toBe("");
    expect(formatViewedAt("2026-12")).toBe("2026-12");
    expect(formatViewedAt("어제")).toBe("어제");
  });
});

describe("receiptNo", () => {
  it("여섯 자리로 채운다", () => {
    expect(receiptNo(1)).toBe("No. 000001");
    expect(receiptNo(1234)).toBe("No. 001234");
  });

  it("여섯 자리를 넘으면 자르지 않는다", () => {
    expect(receiptNo(1234567)).toBe("No. 1234567");
  });
});

describe("placeLabel — 장소는 선택 입력이다", () => {
  it("있으면 그대로 보여준다", () => {
    expect(placeLabel("예술의전당")).toBe("예술의전당");
  });

  it("null 이면 — 로 메운다", () => {
    expect(placeLabel(null)).toBe("—");
  });

  it("공백만 있어도 — 로 메운다", () => {
    expect(placeLabel("   ")).toBe("—");
  });
});

describe("starWidth", () => {
  it("별점을 채운 너비 퍼센트로 바꾼다", () => {
    expect(starWidth(5)).toBe("100%");
    expect(starWidth(4.5)).toBe("90%");
    expect(starWidth(0)).toBe("0%");
  });

  it("범위를 벗어난 값은 0~5 로 가둔다", () => {
    expect(starWidth(7)).toBe("100%");
    expect(starWidth(-1)).toBe("0%");
  });
});

describe("reviewQuote", () => {
  it("따옴표로 감싼다", () => {
    expect(reviewQuote("좋았다")).toBe("“좋았다”");
  });

  it("비어 있으면 따옴표만 남기지 않는다", () => {
    expect(reviewQuote("")).toBe("");
    expect(reviewQuote("  ")).toBe("");
  });
});

describe("isEmpty — 빈 데이터 엣지케이스", () => {
  it("목록이 비면 true", () => {
    expect(isEmpty([])).toBe(true);
  });

  it("하나라도 있으면 false", () => {
    expect(isEmpty([receipt()])).toBe(false);
  });
});
