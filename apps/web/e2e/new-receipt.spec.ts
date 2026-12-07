import { expect, test } from "@playwright/test";

/**
 * 영수증 작성 화면 E2E.
 * 로그인이 필요한 화면이라 비로그인 차단과 공개 화면만 브라우저로 검증한다.
 * 작성 성공 경로는 실제 구글 로그인이 필요해 배포 환경에서 수동 확인한다.
 */

test("비로그인으로 /receipts/new 직접 접근하면 로그인 화면으로 보낸다", async ({
  page,
}) => {
  await page.goto("/receipts/new");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("link", { name: "구글로 계속하기" })).toBeVisible();
});

test("위조한 토큰으로는 작성 화면에 들어갈 수 없다", async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: "token", value: "fake.jwt.nope", url: baseURL ?? "" },
  ]);

  await page.goto("/receipts/new");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("button", { name: "발행하기" })).toHaveCount(0);
});

test("작성 폼이 비로그인 상태의 HTML 에 섞여 나가지 않는다", async ({
  request,
  baseURL,
}) => {
  // page.goto 는 로그인 리다이렉트가 본문을 버려 간헐적으로 실패한다
  const response = await request.get(`${baseURL}/receipts/new`, {
    maxRedirects: 0,
  });
  const html = await response.text();

  expect(html).not.toContain("발행하기");
  expect(html).not.toContain("제목을 입력하세요");
});
