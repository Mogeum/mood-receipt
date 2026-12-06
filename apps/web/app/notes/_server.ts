import "server-only";
import { cookies } from "next/headers";
import type { Category, CategorySlug, Receipt } from "@mood-receipt/types";

const SLUGS: readonly CategorySlug[] = [
  "movie",
  "exhibition",
  "book",
  "performance",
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

/** 상세 화면도 같은 검증을 쓴다 — 복사하지 않는다 */
export function parseReceipt(body: unknown): Receipt | null {
  if (typeof body !== "object" || body === null) return null;

  const id = get(body, "id");
  const title = get(body, "title");
  const viewedAt = get(body, "viewedAt");
  const place = get(body, "place");
  const rating = get(body, "rating");
  const review = get(body, "review");
  const imageUrl = get(body, "imageUrl");
  const isPublic = get(body, "isPublic");
  const createdAt = get(body, "createdAt");

  if (typeof id !== "number") return null;
  if (typeof title !== "string") return null;
  if (typeof viewedAt !== "string") return null;
  if (place !== null && typeof place !== "string") return null;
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
    place,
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
