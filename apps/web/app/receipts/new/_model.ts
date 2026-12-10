import { type CategorySlug, isValidPeriod } from "@mood-receipt/types";

/** 영수증 머리글에 찍히는 영문 표기 */
const SLUG_LABEL: Record<CategorySlug, string> = {
  movie: "MOVIE",
  exhibition: "EXHIBITION",
  book: "BOOK",
  performance: "PERFORMANCE",
  cafe: "CAFE",
};

export const categoryLabel = (slug: CategorySlug): string => SLUG_LABEL[slug];

/** Date → YYYY-MM-DD. toISOString 은 UTC 라 한국에서 날짜가 하루 밀린다 */
export const toYmd = (date: Date): string => {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
};

const DOW = ["일", "월", "화", "수", "목", "금", "토"];

/** 2026.12.01 (화) */
export const formatDateLabel = (date: Date): string =>
  `${toYmd(date).replace(/-/g, ".")} (${DOW[date.getDay()]})`;

export const isSameDay = (a: Date, b: Date): boolean => toYmd(a) === toYmd(b);

/** 오늘 00:00. 미래 날짜를 막는 기준이 된다 */
export const startOfToday = (): Date => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

export const MAX_TITLE = 200;
export const MAX_PLACE = 100;
export const MAX_REVIEW = 500;

export interface FormState {
  categoryId: number | null;
  title: string;
  viewedAt: Date;
  /**
   * 종료일. 기간을 쓰는 카테고리(책)에서만 고른다.
   * null 이면 하루짜리다 — 안 고른 상태가 정상이다.
   */
  endedAt: Date | null;
  place: string;
  rating: number;
  review: string;
  /** 기본은 비공개. 공개는 사용자가 직접 켠다 */
  isPublic: boolean;
}

/** 서버에 보내기 전 화면에서 먼저 걸러낸다. 통과하면 null */
export const validate = (form: FormState): string | null => {
  if (form.categoryId === null) return "카테고리를 선택해주세요";
  if (!form.title.trim()) return "제목을 입력해주세요";
  if (form.title.length > MAX_TITLE) return `제목은 ${MAX_TITLE}자까지 쓸 수 있습니다`;
  if (form.place.length > MAX_PLACE) return `장소는 ${MAX_PLACE}자까지 쓸 수 있습니다`;
  if (!form.review.trim()) return "감상을 입력해주세요";
  if (form.review.length > MAX_REVIEW) return `감상은 ${MAX_REVIEW}자까지 쓸 수 있습니다`;
  // 백엔드 DTO·DB CHECK 와 같은 규칙. 여기서 먼저 막아 왕복을 아낀다
  if (form.endedAt && !isValidPeriod(toYmd(form.viewedAt), toYmd(form.endedAt))) {
    return "종료일이 시작일보다 앞설 수 없습니다";
  }
  return null;
};
