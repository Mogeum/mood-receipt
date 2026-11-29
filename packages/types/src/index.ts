// mood-receipt 공유 타입
// 백엔드(apps/api)와 프론트(apps/web)가 함께 쓴다.
// Prisma 모델과 모양을 맞추되, 날짜는 JSON 직렬화 결과인 string으로 둔다.

/** 카테고리 slug. DB categories.slug 와 일치한다. */
export type CategorySlug = "movie" | "exhibition" | "book" | "performance";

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
  /** 감상일. YYYY-MM-DD */
  viewedAt: string;
  place: string | null;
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
  place?: string;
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
