// 노트 한 권에 붙는 영수증들을 그릴 때 쓰는 표시 변환.
// 노트는 하나이고, 여러 장인 것은 영수증이다.
import type { CategorySlug, Receipt } from "@mood-receipt/types";

/** 영수증 머리글에 찍히는 영문 표기 */
const SLUG_LABEL: Record<CategorySlug, string> = {
  movie: "MOVIE",
  exhibition: "EXHIBITION",
  book: "BOOK",
  performance: "PERFORMANCE",
  cafe: "CAFE",
};

export const categoryLabel = (slug: CategorySlug): string => SLUG_LABEL[slug];

const DOW = ["일", "월", "화", "수", "목", "금", "토"];

/**
 * "2026-12-01" → "2026.12.01 (화)"
 *
 * new Date("2026-12-01") 로 파싱하면 UTC 자정으로 읽혀 한국에서 하루 밀린다.
 * 요일을 구할 때만 Date 를 쓰고, 표시 숫자는 문자열을 그대로 옮긴다.
 */
export const formatViewedAt = (ymd: string): string => {
  const parts = ymd.split("-");
  if (parts.length !== 3) return ymd;

  const [y, m, d] = parts.map(Number);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) {
    return ymd;
  }

  const date = new Date(y, m - 1, d);
  if (Number.isNaN(date.getTime())) return ymd;

  return `${parts[0]}.${parts[1]}.${parts[2]} (${DOW[date.getDay()]})`;
};

/** 영수증 번호. id 1 → "No. 000001" */
export const receiptNo = (id: number): string =>
  `No. ${String(id).padStart(6, "0")}`;

/** 장소는 비어 있을 수 있다. 빈 칸으로 두면 줄이 무너져 — 를 넣는다 */
export const placeLabel = (place: string | null): string =>
  place && place.trim() ? place : "—";

/** 별점을 채운 너비(%)로 바꾼다. 반 칸은 글리프 대신 폭으로 그린다 */
export const starWidth = (rating: number): string => {
  const clamped = Math.min(5, Math.max(0, rating));
  return `${(clamped / 5) * 100}%`;
};

/** 감상은 따옴표로 감싸 보여준다. 비어 있으면 아무것도 넣지 않는다 */
export const reviewQuote = (review: string): string =>
  review.trim() ? `“${review}”` : "";

/** 붙은 영수증이 없는지. 빈 상태 화면을 띄울 기준 */
export const isEmpty = (receipts: Receipt[]): boolean => receipts.length === 0;
