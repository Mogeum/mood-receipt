// mood-receipt 공유 타입
// 백엔드(apps/api)와 프론트(apps/web)가 함께 쓴다.
// Prisma 모델과 모양을 맞추되, 날짜는 JSON 직렬화 결과인 string으로 둔다.

/** 카테고리 slug. DB categories.slug 와 일치한다. */
export type CategorySlug =
  | "movie"
  | "exhibition"
  | "book"
  | "performance"
  | "cafe";

export interface Category {
  id: number;
  slug: CategorySlug;
  name: string;
  order: number;
}

export interface User {
  id: number;
  email: string;
  name: string;
  avatarUrl: string | null;
}

export interface Receipt {
  id: number;
  title: string;
  /** 감상일. 기간이 있으면 시작일. YYYY-MM-DD */
  viewedAt: string;
  /** 종료일. 책의 읽은 기간처럼 여러 날에 걸친 경험에만 있다. YYYY-MM-DD */
  endedAt: string | null;
  place: string | null;
  /** 카페에서 마신 것·먹은 것. 카페 외에는 비어 있다 */
  menu: string | null;
  /** 0.5 단위 0~5 */
  rating: number;
  review: string;
  imageUrl: string | null;
  isPublic: boolean;
  createdAt: string;
  category: Category;
}

export interface CreateReceiptBody {
  title: string;
  viewedAt: string;
  endedAt?: string;
  place?: string;
  menu?: string;
  rating: number;
  review: string;
  imageUrl?: string;
  isPublic?: boolean;
  categoryId: number;
}

export type UpdateReceiptBody = Partial<CreateReceiptBody>;

/** 별점이 0.5 단위 0~5 범위인지 검사한다. DB CHECK 제약과 같은 규칙. */
export function isValidRating(rating: number): boolean {
  return rating >= 0 && rating <= 5 && rating * 2 === Math.floor(rating * 2);
}

/**
 * 기간이 거꾸로가 아닌지 검사한다. DB CHECK 제약(receipts_ended_after_viewed_check)과
 * 같은 규칙 — 종료일이 비어 있으면 통과, 있으면 시작일과 같거나 뒤여야 한다.
 *
 * YYYY-MM-DD 는 사전순 비교가 날짜순과 일치해 Date 로 바꾸지 않는다.
 * new Date("2026-12-01") 는 UTC 자정으로 읽혀 시간대에 따라 하루 밀린다.
 */
export function isValidPeriod(
  viewedAt: string,
  endedAt?: string | null,
): boolean {
  if (!endedAt) return true;
  return endedAt >= viewedAt;
}

/** 카테고리별 전용 필드를 쓰는 slug. 화면과 검증이 같은 값을 본다 */
export const PERIOD_CATEGORIES: readonly CategorySlug[] = ["book"] as const;
export const MENU_CATEGORIES: readonly CategorySlug[] = ["cafe"] as const;

/** 이 카테고리가 기간(종료일)을 쓰는지 */
export const usesPeriod = (slug: CategorySlug): boolean =>
  PERIOD_CATEGORIES.includes(slug);

/** 이 카테고리가 메뉴 칸을 쓰는지 */
export const usesMenu = (slug: CategorySlug): boolean =>
  MENU_CATEGORIES.includes(slug);
