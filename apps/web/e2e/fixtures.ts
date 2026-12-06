import { test as base, type BrowserContext } from "@playwright/test";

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

async function createReceipt(
  context: BrowserContext,
  baseURL: string,
  title = "E2E 영수증",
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
  const categoryId = Reflect.get(list[0] as object, "id");
  if (typeof categoryId !== "number") {
    throw new Error("카테고리 id 를 읽지 못했습니다");
  }

  const response = await context.request.post(`${baseURL}/api/receipts`, {
    data: {
      categoryId,
      title,
      viewedAt: new Date().toISOString().slice(0, 10),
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
  seedReceipt: (title?: string) => Promise<SeededReceipt>;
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

  seedReceipt: async ({ context, baseURL }, use) => {
    await use((title?: string) =>
      createReceipt(context, baseURL ?? "", title),
    );
  },
});

export { expect } from "@playwright/test";
