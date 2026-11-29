import { describe, expect, it } from "vitest";
import { isValidRating } from "./index";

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
