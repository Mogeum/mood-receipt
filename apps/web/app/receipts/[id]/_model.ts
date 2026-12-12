import {
  MAX_AUTHOR,
  MAX_MENU_ITEMS,
  isValidAuthor,
  isValidMenuItem,
  isValidPeriod,
  type MenuItemInput,
} from "@mood-receipt/types";
import { MAX_PLACE, MAX_REVIEW, MAX_TITLE } from "../new/_model";

/**
 * 수정 요청 본문.
 *
 * 공유 타입의 `UpdateReceiptBody` 는 `Partial<CreateReceiptBody>` 라
 * 전부 선택이고 `{}` 도 통과한다. 수정 화면은 폼 전체를 들고 있으므로
 * 바뀐 것만 고르지 않고 현재 값을 통째로 보낸다 — 그래서 필수로 둔다.
 * 장소만 선택이다.
 */
export interface ReceiptUpdateBody {
  categoryId: number;
  title: string;
  viewedAt: string;
  /**
   * 종료일. 빈 문자열을 보내면 지운다 —
   * 책을 다른 카테고리로 바꾸거나 기간을 잘못 넣었을 때 비울 수 있어야 한다.
   */
  endedAt?: string;
  place?: string;
  /** 저자. 책이면 비울 수 없다. 책이 아니면 보내지 않는다 */
  author?: string;
  /** 카페 품목. 보낸 배열로 통째로 바뀐다 — 빈 배열은 전부 지운다 */
  menuItems?: MenuItemInput[];
  rating: number;
  review: string;
  isPublic: boolean;
}

/** 서버에 보내기 전 화면에서 먼저 걸러낸다. 통과하면 null */
export const validateUpdate = (body: ReceiptUpdateBody): string | null => {
  if (!body.title.trim()) return "제목을 입력해주세요";
  if (body.title.length > MAX_TITLE)
    return `제목은 ${MAX_TITLE}자까지 쓸 수 있습니다`;
  if ((body.place ?? "").length > MAX_PLACE)
    return `장소는 ${MAX_PLACE}자까지 쓸 수 있습니다`;
  if (!body.review.trim()) return "감상을 입력해주세요";
  if (body.review.length > MAX_REVIEW)
    return `감상은 ${MAX_REVIEW}자까지 쓸 수 있습니다`;
  // 백엔드 DTO·DB CHECK 와 같은 규칙. 빈 문자열은 "지운다" 라 검사하지 않는다
  if (!isValidPeriod(body.viewedAt, body.endedAt || null)) {
    return "종료일이 시작일보다 앞설 수 없습니다";
  }

  /**
   * 저자는 보낼 때만 본다.
   * 보내지 않는 것은 "책이 아니다" 는 뜻이고, 보내면서 비우는 것은 막는다 —
   * 백엔드도 같은 규칙이다 (책이면 assertAuthor).
   */
  if (body.author !== undefined && !isValidAuthor(body.author)) {
    return "저자를 입력해주세요";
  }
  if ((body.author ?? "").length > MAX_AUTHOR) {
    return `저자는 ${MAX_AUTHOR}자까지 쓸 수 있습니다`;
  }

  const items = body.menuItems ?? [];
  if (items.length > MAX_MENU_ITEMS) {
    return `품목은 ${MAX_MENU_ITEMS}개까지 넣을 수 있습니다`;
  }
  if (items.some((item) => !isValidMenuItem(item))) {
    return "품목을 확인해주세요 (수량은 1~99)";
  }

  return null;
};
