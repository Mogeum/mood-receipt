import { describe, expect, it } from "vitest";
import type { Receipt } from "@mood-receipt/types";
import {
  categoryLabel,
  dateLabel,
  formatPeriod,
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
  author: "",
  menuItems: [],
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

describe("dateLabel — 카테고리별 날짜 칸 이름", () => {
  it.each([
    ["movie", "관람일"],
    ["exhibition", "관람일"],
    ["performance", "관람일"],
    ["book", "읽은 기간"],
    ["cafe", "방문일"],
  ] as const)("%s → %s", (slug, expected) => {
    expect(dateLabel(slug)).toBe(expected);
  });
});

describe("formatPeriod — 기간 표시", () => {
  it("기간이 없으면 하루로 그린다", () => {
    expect(formatPeriod("2026-11-30", null)).toBe("2026.11.30 (월)");
  });

  it("기간이 있으면 시작 ~ 종료 (며칠)", () => {
    expect(formatPeriod("2026-11-20", "2026-12-01")).toBe(
      "2026.11.20 ~ 12.01 (12일)",
    );
  });

  // "12.01 ~ 12.01 (1일)" 은 읽기 나쁘다
  it("같은 날이면 기간으로 쓰지 않는다", () => {
    expect(formatPeriod("2026-12-01", "2026-12-01")).toBe("2026.12.01 (화)");
  });

  it("해를 넘기면 뒤쪽에 연도를 남긴다", () => {
    expect(formatPeriod("2026-12-25", "2027-01-03")).toBe(
      "2026.12.25 ~ 2027.01.03 (10일)",
    );
  });

  it("같은 해면 뒤쪽 연도를 뗀다", () => {
    expect(formatPeriod("2026-02-27", "2026-03-02")).toBe(
      "2026.02.27 ~ 03.02 (4일)",
    );
  });

  // 윤년: 2028-02-29 가 존재한다
  it("윤년 2월을 넘겨도 날수가 맞다", () => {
    expect(formatPeriod("2028-02-27", "2028-03-01")).toBe(
      "2028.02.27 ~ 03.01 (4일)",
    );
  });

  /**
   * 서머타임이 있는 시간대에서는 하루가 23시간이나 25시간이 된다.
   * 나눗셈만 하면 11.5일이 되어 날수가 틀어진다 — Math.round 가 흡수한다.
   * (로컬이 UTC+9 라 이 테스트는 TZ 를 바꿔 돌려야 의미가 있다)
   */
  it("서머타임 경계를 넘어도 날수가 맞다", () => {
    expect(formatPeriod("2026-03-07", "2026-03-09")).toContain("(3일)");
    expect(formatPeriod("2026-11-01", "2026-11-02")).toContain("(2일)");
  });

  it("빈 데이터: 빈 문자열은 기간으로 보지 않는다", () => {
    expect(formatPeriod("2026-11-30", "")).toBe("2026.11.30 (월)");
  });

  it("에러 응답: 깨진 종료일이면 시작일만 그린다", () => {
    expect(formatPeriod("2026-11-30", "어제")).toBe("2026.11.30 (월)");
    expect(formatPeriod("2026-11-30", "2026-13")).toBe("2026.11.30 (월)");
  });
});
