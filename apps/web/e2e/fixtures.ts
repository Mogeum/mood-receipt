import { test as base, type BrowserContext } from "@playwright/test";
import { usesAuthor, type CategorySlug } from "@mood-receipt/types";

/** DB 의 slug 는 string 이다. 아는 값인지 확인해서 좁힌다 */
const toSlug = (slug: string): CategorySlug => {
  const known: readonly CategorySlug[] = [
    "movie",
    "exhibition",
    "book",
    "performance",
    "cafe",
  ];
  const found = known.find((s) => s === slug);
  if (!found) throw new Error(`알 수 없는 카테고리 slug: ${slug}`);
  return found;
};

/**
 * 로그인된 상태로 테스트하기 위한 픽스처.
 *
 * 구글 동의 화면은 자동화할 수 없어서 백엔드의 테스트 로그인을 쓴다.
 * (POST /auth/dev-login — 운영에서는 404)
 */

/** 프록시(/api)를 거쳐 토큰을 받는다. 실제 요청 경로와 같아진다 */
async function fetchTestToken(
  context: BrowserContext,
  baseURL: string,
): Promise<string> {
  const response = await context.request.post(`${baseURL}/api/auth/dev-login`);

  if (!response.ok()) {
    throw new Error(
      `테스트 로그인 실패 (${response.status()}). ` +
        `백엔드가 켜져 있고 NODE_ENV 가 production 이 아닌지 확인하세요.`,
    );
  }

  const body: unknown = await response.json();
  if (typeof body !== "object" || body === null) {
    throw new Error("테스트 로그인 응답이 객체가 아닙니다");
  }

  const token = Reflect.get(body, "token");
  if (typeof token !== "string" || token.length === 0) {
    throw new Error("테스트 로그인 응답에 token 이 없습니다");
  }

  return token;
}

/** 목록 화면을 검증하려면 영수증이 한 장은 있어야 한다 */
export interface SeededReceipt {
  id: number;
  title: string;
}

interface SeedOptions {
  /** 어느 카테고리로 만들지. 생략하면 첫 카테고리 */
  slug?: string;
  /** 종료일(YYYY-MM-DD). 기간이 있는 기록을 만들 때 쓴다 */
  endedAt?: string;
  /** 저자. 책에서는 필수라 생략하면 기본값이 들어간다 */
  author?: string;
  /** 카페 메뉴 품목 */
  menuItems?: { name: string; quantity: number }[];
}

async function createReceipt(
  context: BrowserContext,
  baseURL: string,
  title = "E2E 영수증",
  options: SeedOptions = {},
): Promise<SeededReceipt> {
  const categories = await context.request.get(`${baseURL}/api/categories`);
  if (!categories.ok()) {
    throw new Error(`카테고리 조회 실패 (${categories.status()})`);
  }

  const list: unknown = await categories.json();
  if (!Array.isArray(list) || list.length === 0) {
    throw new Error("카테고리가 비어 있습니다");
  }

  // id 를 박아두지 않는다 — 환경마다 다르다
  const wanted = options.slug
    ? list.find((c) => Reflect.get(c as object, "slug") === options.slug)
    : list[0];
  if (wanted === undefined) {
    throw new Error(`카테고리를 찾지 못했습니다: ${options.slug}`);
  }
  const categoryId = Reflect.get(wanted as object, "id");
  if (typeof categoryId !== "number") {
    throw new Error("카테고리 id 를 읽지 못했습니다");
  }

  // 저자가 필수인 카테고리(책)는 채워 보낸다. slug 를 박지 않고 공유 함수로 묻는다
  const slug = Reflect.get(wanted as object, "slug");
  const needsAuthor = typeof slug === "string" && usesAuthor(toSlug(slug));

  const response = await context.request.post(`${baseURL}/api/receipts`, {
    data: {
      categoryId,
      title,
      viewedAt: new Date().toISOString().slice(0, 10),
      ...(options.endedAt ? { endedAt: options.endedAt } : {}),
      ...(needsAuthor ? { author: options.author ?? "E2E 저자" } : {}),
      ...(options.menuItems ? { menuItems: options.menuItems } : {}),
      place: "테스트 극장",
      rating: 4.5,
      review: "E2E 가 만든 영수증입니다.",
    },
  });

  if (!response.ok()) {
    throw new Error(
      `영수증 생성 실패 (${response.status()}): ${await response.text()}`,
    );
  }

  // 상세·수정·삭제 테스트가 id 를 알아야 한다
  const body: unknown = await response.json();
  if (typeof body !== "object" || body === null) {
    throw new Error("영수증 생성 응답이 객체가 아닙니다");
  }
  const id = Reflect.get(body, "id");
  if (typeof id !== "number") {
    throw new Error("영수증 생성 응답에 id 가 없습니다");
  }
  return { id, title };
}

/**
 * 쓰는 쪽에서 `await login()` 을 호출해야 로그인된다.
 * 자동으로 걸면 비로그인 차단 테스트가 같이 깨진다.
 *
 * `seedReceipt()` 는 로그인 뒤에 부른다. 목록에 그릴 것이 없으면
 * 카드 검증이 통째로 건너뛰어지므로, 필요한 테스트가 직접 만든다.
 */
export const test = base.extend<{
  login: () => Promise<void>;
  seedReceipt: (
    title?: string,
    options?: SeedOptions,
  ) => Promise<SeededReceipt>;
}>({
  login: async ({ context, baseURL }, use) => {
    await use(async () => {
      const token = await fetchTestToken(context, baseURL ?? "");

      await context.addCookies([
        {
          name: "token",
          value: token,
          url: baseURL ?? "",
          httpOnly: true,
          sameSite: "Lax",
        },
      ]);
    });
  },

  /**
   * 만든 영수증을 테스트가 끝나면 지운다.
   *
   * 각 테스트에 뒷정리를 맡기면 빠뜨린다 — 실제로 테스트 계정에
   * 100장 넘게 쌓여 목록 HTML 이 2MB 가 되고 새로고침 연타 테스트가
   * 타임아웃으로 터졌다. 픽스처가 자기가 만든 것을 책임진다.
   */
  seedReceipt: async ({ context, baseURL }, use) => {
    const created: number[] = [];

    await use(async (title?: string, options?: SeedOptions) => {
      const seeded = await createReceipt(
        context,
        baseURL ?? "",
        title,
        options,
      );
      created.push(seeded.id);
      return seeded;
    });

    // 테스트가 직접 지운 것은 404 가 되므로 그것까지 실패로 보지 않는다.
    // 그 외의 실패는 알려야 한다 — 조용히 넘기면 또 쌓인다
    const failed: string[] = [];
    for (const id of created) {
      const res = await context.request.delete(`${baseURL}/api/receipts/${id}`);
      if (res.status() !== 204 && res.status() !== 404) {
        failed.push(`${id}(${res.status()})`);
      }
    }
    if (failed.length > 0) {
      throw new Error(`영수증 정리 실패: ${failed.join(", ")}`);
    }
  },
});

export { expect } from "@playwright/test";
