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
  place?: string;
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
  return null;
};
