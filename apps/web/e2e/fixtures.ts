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

/**
 * 쓰는 쪽에서 `await login()` 을 호출해야 로그인된다.
 * 자동으로 걸면 비로그인 차단 테스트가 같이 깨진다.
 */
export const test = base.extend<{ login: () => Promise<void> }>({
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
});

export { expect } from "@playwright/test";
