import "server-only";
import { cookies } from "next/headers";
import type {
  Category,
  CategorySlug,
  MenuItem,
  Receipt,
} from "@mood-receipt/types";

const SLUGS: readonly CategorySlug[] = [
  "movie",
  "exhibition",
  "book",
  "performance",
  "cafe",
];

/**
 * 조회 결과.
 *
 * 빈 배열과 실패를 같은 값으로 두면 안 된다 — 백엔드가 죽었을 때
 * "아직 비어 있어요" 가 떠서 사용자가 기록이 사라진 줄 안다.
 */
export type ReceiptsResult =
  | { ok: true; receipts: Receipt[] }
  | { ok: false };

const get = (obj: object, key: string): unknown =>
  key in obj ? Reflect.get(obj, key) : undefined;

/**
 * 비어 있어도 되는 문자열인지.
 *
 * 필드가 아예 없는 응답(undefined)도 통과시킨다 — 카테고리 전용 필드는
 * 모든 영수증에 있지 않고, 구버전 API 응답에는 키 자체가 없다.
 * 있으면서 타입이 틀린 경우만 거부한다.
 */
const isNullableString = (value: unknown): value is string | null | undefined =>
  value === null || value === undefined || typeof value === "string";

/** 백엔드 응답을 믿지 않고 모양을 확인한다 */
function parseCategory(body: unknown): Category | null {
  if (typeof body !== "object" || body === null) return null;

  const id = get(body, "id");
  const slug = get(body, "slug");
  const name = get(body, "name");
  const order = get(body, "order");

  if (typeof id !== "number") return null;
  if (typeof name !== "string") return null;
  if (typeof order !== "number") return null;
  if (typeof slug !== "string") return null;

  const found = SLUGS.find((s) => s === slug);
  if (found === undefined) return null;

  return { id, slug: found, name, order };
}

/**
 * 품목 배열. 백엔드 응답을 믿지 않고 모양을 확인한다.
 *
 * 키가 아예 없는 응답(구버전 API)은 빈 배열로 받아들인다.
 * 배열이지만 안에 깨진 줄이 있으면 null 을 돌려 그 영수증을 버린다 —
 * 일부만 그리면 "품목이 3개였는데 2개만 보인다" 가 되어 더 나쁘다.
 */
function parseMenuItems(body: unknown): MenuItem[] | null {
  if (body === undefined || body === null) return [];
  if (!Array.isArray(body)) return null;

  const items: MenuItem[] = [];
  for (const row of body) {
    if (typeof row !== "object" || row === null) return null;

    const id = get(row, "id");
    const name = get(row, "name");
    const quantity = get(row, "quantity");

    if (typeof id !== "number") return null;
    if (typeof name !== "string") return null;
    if (typeof quantity !== "number") return null;

    items.push({ id, name, quantity });
  }
  return items;
}

/** 상세 화면도 같은 검증을 쓴다 — 복사하지 않는다 */
export function parseReceipt(body: unknown): Receipt | null {
  if (typeof body !== "object" || body === null) return null;

  const id = get(body, "id");
  const title = get(body, "title");
  const viewedAt = get(body, "viewedAt");
  const endedAt = get(body, "endedAt");
  const place = get(body, "place");
  const author = get(body, "author");
  const menuItems = parseMenuItems(get(body, "menuItems"));
  const rating = get(body, "rating");
  const review = get(body, "review");
  const imageUrl = get(body, "imageUrl");
  const isPublic = get(body, "isPublic");
  const createdAt = get(body, "createdAt");

  if (typeof id !== "number") return null;
  if (typeof title !== "string") return null;
  if (typeof viewedAt !== "string") return null;
  if (place !== null && typeof place !== "string") return null;

  // 카테고리 전용 필드. 없는 응답(구버전 API)도 받아들여 null 로 둔다 —
  // 있으면서 타입이 틀린 경우만 거부한다
  if (!isNullableString(endedAt)) return null;
  // 저자는 NOT NULL 이라 항상 문자열이다 (책이 아니면 빈 문자열)
  if (typeof author !== "string") return null;
  // 모양이 깨진 품목이 섞이면 그 영수증을 버린다
  if (menuItems === null) return null;

  if (typeof rating !== "number") return null;
  if (typeof review !== "string") return null;
  if (imageUrl !== null && typeof imageUrl !== "string") return null;
  if (typeof isPublic !== "boolean") return null;
  if (typeof createdAt !== "string") return null;

  const category = parseCategory(get(body, "category"));
  if (category === null) return null;

  return {
    id,
    title,
    viewedAt,
    endedAt: endedAt ?? null,
    place,
    author,
    menuItems,
    rating,
    review,
    imageUrl,
    isPublic,
    createdAt,
    category,
  };
}

/**
 * 내가 붙인 영수증 전부. 서버에서 먼저 받아 첫 렌더에 바로 그린다.
 *
 * 정렬은 백엔드가 한다 (viewedAt desc, id desc). 여기서 다시 정렬하면
 * 기준이 두 곳에 생긴다.
 */
export async function fetchMyReceiptsOnServer(): Promise<ReceiptsResult> {
  const apiUrl = process.env.API_URL;
  if (!apiUrl) return { ok: false };

  const token = (await cookies()).get("token")?.value;
  if (!token) return { ok: false };

  try {
    const res = await fetch(`${apiUrl}/receipts`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return { ok: false };

    const body: unknown = await res.json();
    if (!Array.isArray(body)) return { ok: false };

    const parsed = body.map(parseReceipt);
    return { ok: true, receipts: parsed.filter((r): r is Receipt => r !== null) };
  } catch {
    // Render Free 슬립 등으로 백엔드에 닿지 못한 경우
    return { ok: false };
  }
}
