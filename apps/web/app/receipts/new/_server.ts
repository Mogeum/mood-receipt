import "server-only";
import type { Category, CategorySlug } from "@mood-receipt/types";

const SLUGS: readonly CategorySlug[] = [
  "movie",
  "exhibition",
  "book",
  "performance",
  "cafe",
];

/** 백엔드 응답을 믿지 않고 모양을 확인한다 */
function parseCategory(body: unknown): Category | null {
  if (typeof body !== "object" || body === null) return null;

  const get = (key: string): unknown =>
    key in body ? Reflect.get(body, key) : undefined;

  const id = get("id");
  const slug = get("slug");
  const name = get("name");
  const order = get("order");

  if (typeof id !== "number") return null;
  if (typeof name !== "string") return null;
  if (typeof order !== "number") return null;
  if (typeof slug !== "string") return null;

  const found = SLUGS.find((s) => s === slug);
  if (found === undefined) return null;

  return { id, slug: found, name, order };
}

/** 작성 화면의 선택지. 서버에서 먼저 받아 첫 렌더에 바로 그린다 */
export async function fetchCategoriesOnServer(): Promise<Category[]> {
  const apiUrl = process.env.API_URL;
  if (!apiUrl) return [];

  try {
    const res = await fetch(`${apiUrl}/categories`, { cache: "no-store" });
    if (!res.ok) return [];

    const body: unknown = await res.json();
    if (!Array.isArray(body)) return [];

    const parsed = body.map(parseCategory);
    return parsed.filter((c): c is Category => c !== null);
  } catch {
    // Render Free 슬립 등으로 백엔드에 닿지 못한 경우
    return [];
  }
}
