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

/**
 * 날짜 칸의 이름. 카테고리마다 이 경험을 뭐라 부르는지가 다르다.
 *
 * 장소 칸은 "장소" 로 통일한다 — 카테고리별로 바꾸면 수정 중에 카테고리를
 * 바꿀 때 이름이 튄다.
 */
const DATE_LABEL: Record<CategorySlug, string> = {
  movie: "관람일",
  exhibition: "관람일",
  book: "읽은 기간",
  performance: "관람일",
  cafe: "방문일",
};

export const dateLabel = (slug: CategorySlug): string => DATE_LABEL[slug];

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

/** 하루 차이를 센다. 양 끝을 포함해 11.20~12.01 은 12일이다 */
const countDays = (from: string, to: string): number | null => {
  const a = from.split("-").map(Number);
  const b = to.split("-").map(Number);
  if (a.length !== 3 || b.length !== 3) return null;
  if ([...a, ...b].some((n) => !Number.isInteger(n))) return null;

  const start = new Date(a[0], a[1] - 1, a[2]);
  const end = new Date(b[0], b[1] - 1, b[2]);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;

  // 로컬 자정끼리의 차이라 시간대에 영향받지 않는다
  return Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
};

/**
 * 날짜 칸에 찍히는 값.
 *
 * 기간이 있으면 "2026.11.20 ~ 12.01 (12일)", 없으면 하루로 그린다.
 * 같은 해면 뒤쪽의 연도를 떼고, 같은 날이면 기간으로 쓰지 않는다 —
 * "12.01 ~ 12.01 (1일)" 은 읽기 나쁘다.
 */
export const formatPeriod = (
  viewedAt: string,
  endedAt: string | null,
): string => {
  if (!endedAt || endedAt === viewedAt) return formatViewedAt(viewedAt);

  const days = countDays(viewedAt, endedAt);
  if (days === null) return formatViewedAt(viewedAt);

  const sameYear = viewedAt.slice(0, 4) === endedAt.slice(0, 4);
  const left = viewedAt.replaceAll("-", ".");
  const right = (sameYear ? endedAt.slice(5) : endedAt).replaceAll("-", ".");

  return `${left} ~ ${right} (${days}일)`;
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
