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

/**
 * 영수증 품목 한 줄. 지금은 카페 메뉴에만 쓴다.
 * 가격은 두지 않는다 — 문화 기록이지 가계부가 아니다.
 */
export interface MenuItem {
  id: number;
  name: string;
  /** 1 이상 */
  quantity: number;
}

/** 품목을 보낼 때. id 는 서버가 만들고 순서는 배열 순서를 따른다 */
export interface MenuItemInput {
  name: string;
  quantity: number;
}

export interface Receipt {
  id: number;
  title: string;
  /** 감상일. 기간이 있으면 시작일. YYYY-MM-DD */
  viewedAt: string;
  /** 종료일. 책의 읽은 기간처럼 여러 날에 걸친 경험에만 있다. YYYY-MM-DD */
  endedAt: string | null;
  place: string | null;
  /** 책의 저자. 책에서는 비어 있지 않고, 그 외 카테고리에서는 빈 문자열이다 */
  author: string;
  /** 카페에서 마신 것·먹은 것. 순서대로 온다. 카페 외에는 빈 배열 */
  menuItems: MenuItem[];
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
  /** 책이면 필수. 그 외에는 보내지 않아도 된다 */
  author?: string;
  /** 카페 메뉴 품목. 보낸 순서대로 저장된다 */
  menuItems?: MenuItemInput[];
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

/**
 * 카테고리 한글 이름. DB categories.name 과 같은 값이다.
 *
 * DB 를 읽을 수 없는 자리(정적으로 그려지는 안내문 등)에서 쓴다.
 * Record<CategorySlug, …> 라 카테고리를 더하면 컴파일에서 잡힌다 —
 * 실제로 카페를 추가했을 때 안내문에서 빠진 것을 아무도 몰랐다.
 */
export const CATEGORY_NAMES: Record<CategorySlug, string> = {
  movie: "영화",
  exhibition: "전시",
  book: "책",
  performance: "공연",
  cafe: "카페",
};

/** 안내문에 쓰는 순서대로 나열한 이름. DB order 와 같다 */
export const CATEGORY_NAME_LIST: readonly string[] = [
  CATEGORY_NAMES.movie,
  CATEGORY_NAMES.exhibition,
  CATEGORY_NAMES.book,
  CATEGORY_NAMES.performance,
  CATEGORY_NAMES.cafe,
] as const;

/** 카테고리별 전용 필드를 쓰는 slug. 화면과 검증이 같은 값을 본다 */
export const PERIOD_CATEGORIES: readonly CategorySlug[] = ["book"] as const;
export const MENU_CATEGORIES: readonly CategorySlug[] = ["cafe"] as const;
export const AUTHOR_CATEGORIES: readonly CategorySlug[] = ["book"] as const;

/** 이 카테고리가 기간(종료일)을 쓰는지 */
export const usesPeriod = (slug: CategorySlug): boolean =>
  PERIOD_CATEGORIES.includes(slug);

/** 이 카테고리가 메뉴 칸을 쓰는지 */
export const usesMenu = (slug: CategorySlug): boolean =>
  MENU_CATEGORIES.includes(slug);

/**
 * 이 카테고리가 저자를 쓰는지. 쓰는 카테고리에서는 **필수**다.
 *
 * DB 는 `author` 가 NOT NULL 인 것만 보장한다 — "책일 때만 필수" 를
 * SQL 로 표현하면 categoryId 를 박아야 해서 환경마다 깨진다.
 * 그 판단을 이 함수 하나로 모아 화면과 API 가 함께 본다.
 */
export const usesAuthor = (slug: CategorySlug): boolean =>
  AUTHOR_CATEGORIES.includes(slug);

export const MAX_AUTHOR = 100;
export const MAX_MENU_NAME = 100;
export const MAX_MENU_ITEMS = 20;
export const MAX_MENU_QUANTITY = 99;

/** 저자가 채워져 있는지. 공백만 있으면 비어 있는 것으로 본다 */
export const isValidAuthor = (author?: string | null): boolean =>
  typeof author === "string" && author.trim().length > 0;

/**
 * 품목 한 줄이 쓸 만한지. DB CHECK 와 같은 규칙 —
 * 이름이 공백만이면 안 되고 수량은 1 이상이다.
 */
export function isValidMenuItem(item: MenuItemInput): boolean {
  if (item.name.trim().length === 0) return false;
  if (item.name.length > MAX_MENU_NAME) return false;
  if (!Number.isInteger(item.quantity)) return false;
  return item.quantity >= 1 && item.quantity <= MAX_MENU_QUANTITY;
}
