import { describe, expect, it } from "vitest";
import {
  MAX_REVIEW,
  MAX_TITLE,
  categoryLabel,
  formatDateLabel,
  isSameDay,
  toYmd,
  validate,
  type FormState,
} from "../_model";

const form = (over: Partial<FormState> = {}): FormState => ({
  categoryId: 2,
  title: "듄 파트2",
  viewedAt: new Date(2026, 10, 30),
  endedAt: null,
  place: "CGV 용산",
  author: "",
  menuItems: [],
  rating: 4.5,
  review: "모래가 좋았다",
  isPublic: false,
  ...over,
});

describe("toYmd — 로컬 날짜를 그대로 쓴다", () => {
  it("월·일을 두 자리로 채운다", () => {
    expect(toYmd(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  // toISOString 은 UTC 기준이라 한국(UTC+9)에서 자정 무렵 하루 밀린다
  it("자정 직후도 그날 날짜를 유지한다 (UTC 변환 금지)", () => {
    expect(toYmd(new Date(2026, 11, 1, 0, 30))).toBe("2026-12-01");
  });

  it("23시도 그날 날짜를 유지한다", () => {
    expect(toYmd(new Date(2026, 11, 1, 23, 30))).toBe("2026-12-01");
  });
});

describe("formatDateLabel", () => {
  it("YYYY.MM.DD (요일) 로 만든다", () => {
    // 2026-12-01 은 화요일
    expect(formatDateLabel(new Date(2026, 11, 1))).toBe("2026.12.01 (화)");
  });
});

describe("isSameDay", () => {
  it("시각이 달라도 같은 날이면 true", () => {
    expect(
      isSameDay(new Date(2026, 11, 1, 1), new Date(2026, 11, 1, 23)),
    ).toBe(true);
  });

  it("하루 차이는 false", () => {
    expect(isSameDay(new Date(2026, 11, 1), new Date(2026, 11, 2))).toBe(false);
  });
});

describe("categoryLabel", () => {
  it("slug 를 영문 표기로 바꾼다", () => {
    expect(categoryLabel("movie")).toBe("MOVIE");
    expect(categoryLabel("performance")).toBe("PERFORMANCE");
  });
});

describe("validate — 서버에 보내기 전 검사", () => {
  it("정상 입력은 null", () => {
    expect(validate(form(), "movie")).toBeNull();
  });

  it("빈 데이터: 카테고리 미선택", () => {
    expect(validate(form({ categoryId: null }), "movie")).toBe("카테고리를 선택해주세요");
  });

  it("빈 데이터: 제목 없음", () => {
    expect(validate(form({ title: "" }), "movie")).toBe("제목을 입력해주세요");
  });

  it("빈 데이터: 제목이 공백뿐", () => {
    expect(validate(form({ title: "   " }), "movie")).toBe("제목을 입력해주세요");
  });

  it("빈 데이터: 감상 없음", () => {
    expect(validate(form({ review: "" }), "movie")).toBe("감상을 입력해주세요");
  });

  it("장소는 비어도 통과한다 (선택 항목)", () => {
    expect(validate(form({ place: "" }), "movie")).toBeNull();
  });

  it("에러 응답: 제목 길이 초과", () => {
    const over = "가".repeat(MAX_TITLE + 1);
    expect(validate(form({ title: over }), "movie")).toContain(String(MAX_TITLE));
  });

  it("에러 응답: 감상 길이 초과", () => {
    const over = "가".repeat(MAX_REVIEW + 1);
    expect(validate(form({ review: over }), "movie")).toContain(String(MAX_REVIEW));
  });

  it("경계값: 제목이 정확히 최대 길이면 통과", () => {
    expect(validate(form({ title: "가".repeat(MAX_TITLE) }), "movie")).toBeNull();
  });

  it("별점 0 도 통과한다 (별점 없음을 고를 수 있다)", () => {
    expect(validate(form({ rating: 0 }), "movie")).toBeNull();
  });
});
