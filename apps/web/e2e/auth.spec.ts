import { expect, test } from "@playwright/test";

/**
 * 인증 E2E.
 * 비로그인 차단은 PPR 스트리밍으로 동작하므로 curl 로는 검증할 수 없다.
 * 실제 브라우저가 필요하다.
 */

test("비로그인으로 / 접근하면 로그인 화면으로 보낸다", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("link", { name: "구글로 계속하기" })).toBeVisible();
});

test("비로그인으로 /notes 직접 접근하면 로그인 화면으로 보낸다", async ({
  page,
}) => {
  await page.goto("/notes");

  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole("link", { name: "구글로 계속하기" }),
  ).toBeVisible();
});

test("위조한 토큰으로는 노트에 들어갈 수 없다", async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: "token", value: "fake.jwt.nope", url: baseURL ?? "" },
  ]);

  await page.goto("/notes");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText("님의 노트")).toHaveCount(0);
});

test("노트 내용이 비로그인 상태에 노출되지 않는다", async ({
  request,
  baseURL,
}) => {
  // page.goto 로 받으면 로그인 리다이렉트가 본문을 버려
  // "No resource with given identifier found" 가 난다 (병렬 실행 시 간헐적).
  // 리다이렉트를 따라가지 않는 요청으로 원본 HTML 을 그대로 읽는다
  const response = await request.get(`${baseURL}/notes`, { maxRedirects: 0 });
  const html = await response.text();

  // 정적 shell 에 사용자 데이터가 섞여 나가면 안 된다
  expect(html).not.toContain("님의 노트");
  expect(html).not.toContain("로그아웃");
});

test("로그인 화면은 비로그인 상태로 열린다", async ({ page }) => {
  await page.goto("/login");

  // 영수증 모양이라 MOOD RECEIPT 가 머리글·제목·바닥글 세 곳에 있다.
  // 가운데 제목 하나만 본다
  await expect(page.locator("b", { hasText: "MOOD RECEIPT" })).toBeVisible();
  await expect(page.getByText("문화 영수증")).toBeVisible();
});

test("로그인 버튼은 프록시를 우회하는 경로를 가리킨다", async ({ page }) => {
  await page.goto("/login");

  const href = await page
    .getByRole("link", { name: "구글로 계속하기" })
    .getAttribute("href");

  // /api 를 타면 프록시의 fetch 가 OAuth 302 를 삼킨다
  expect(href).toBe("/auth/google");
});
