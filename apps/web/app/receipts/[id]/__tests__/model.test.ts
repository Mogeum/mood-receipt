import { describe, expect, it } from "vitest";
import {
  validateUpdate,
  type ReceiptUpdateBody,
} from "../_model";

const body = (over: Partial<ReceiptUpdateBody> = {}): ReceiptUpdateBody => ({
  categoryId: 2,
  title: "듄 파트2",
  viewedAt: "2026-11-30",
  place: "CGV 용산",
  rating: 4.5,
  review: "모래가 좋았다",
  isPublic: false,
  ...over,
});

describe("validateUpdate", () => {
  it("정상 입력은 null", () => {
    expect(validateUpdate(body())).toBeNull();
  });

  describe("빈 데이터", () => {
    it("제목이 없으면 막는다", () => {
      expect(validateUpdate(body({ title: "" }))).toBe("제목을 입력해주세요");
    });

    it("제목이 공백뿐이어도 막는다", () => {
      expect(validateUpdate(body({ title: "   " }))).toBe(
        "제목을 입력해주세요",
      );
    });

    it("감상이 없으면 막는다", () => {
      expect(validateUpdate(body({ review: "" }))).toBe("감상을 입력해주세요");
    });

    it("장소는 비어도 통과한다 (선택 항목)", () => {
      expect(validateUpdate(body({ place: "" }))).toBeNull();
    });

    it("장소를 아예 안 보내도 통과한다", () => {
      expect(validateUpdate(body({ place: undefined }))).toBeNull();
    });
  });

  describe("에러 응답: 길이 초과", () => {
    it("제목 200자 초과", () => {
      expect(validateUpdate(body({ title: "가".repeat(201) }))).toBe(
        "제목은 200자까지 쓸 수 있습니다",
      );
    });

    it("장소 100자 초과", () => {
      expect(validateUpdate(body({ place: "가".repeat(101) }))).toBe(
        "장소는 100자까지 쓸 수 있습니다",
      );
    });

    it("감상 500자 초과", () => {
      expect(validateUpdate(body({ review: "가".repeat(501) }))).toBe(
        "감상은 500자까지 쓸 수 있습니다",
      );
    });
  });

  describe("경계값", () => {
    it("제목이 정확히 200자면 통과", () => {
      expect(validateUpdate(body({ title: "가".repeat(200) }))).toBeNull();
    });

    it("감상이 정확히 500자면 통과", () => {
      expect(validateUpdate(body({ review: "가".repeat(500) }))).toBeNull();
    });

    it("별점 0 도 통과한다", () => {
      expect(validateUpdate(body({ rating: 0 }))).toBeNull();
    });
  });
});
