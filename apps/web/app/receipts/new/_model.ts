import {
  MAX_AUTHOR,
  MAX_MENU_ITEMS,
  isValidAuthor,
  isValidMenuItem,
  isValidPeriod,
  usesAuthor,
  type CategorySlug,
  type MenuItemInput,
} from "@mood-receipt/types";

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
  /** 저자. 책에서는 필수이고 그 외에는 쓰지 않는다 */
  author: string;
  /** 카페 메뉴 품목. 화면에서 줄을 더하고 지운다 */
  menuItems: MenuItemInput[];
  rating: number;
  review: string;
  /** 기본은 비공개. 공개는 사용자가 직접 켠다 */
  isPublic: boolean;
}

/**
 * 서버에 보내기 전 화면에서 먼저 걸러낸다. 통과하면 null.
 *
 * slug 를 함께 받는다 — 저자가 필수인지, 품목을 쓰는지는 카테고리로 정해지고
 * 폼은 id 만 들고 있다. 선택 인자로 두면 빠뜨려도 조용히 통과하므로 필수다.
 */
export const validate = (
  form: FormState,
  slug: CategorySlug | undefined,
): string | null => {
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

  // 저자는 책에서만 필수다. 백엔드 assertAuthor 와 같은 규칙
  if (slug !== undefined && usesAuthor(slug) && !isValidAuthor(form.author)) {
    return "저자를 입력해주세요";
  }
  if (form.author.length > MAX_AUTHOR) {
    return `저자는 ${MAX_AUTHOR}자까지 쓸 수 있습니다`;
  }

  // 빈 줄은 발행할 때 버린다 — 막지 않는다.
  // 채워 넣은 줄만 규칙을 본다 (수량 1~99, 이름 길이)
  const filled = form.menuItems.filter((item) => item.name.trim());
  if (filled.length > MAX_MENU_ITEMS) {
    return `품목은 ${MAX_MENU_ITEMS}개까지 넣을 수 있습니다`;
  }
  if (filled.some((item) => !isValidMenuItem(item))) {
    return "품목을 확인해주세요 (수량은 1~99)";
  }

  return null;
};
