import { expect, test } from "./fixtures";

/**
 * 파괴 테스트 — CLAUDE.md 의 필수 제출물 3번.
 * 로컬은 지연이 0ms 라 문제가 안 보이므로 배포본도 때린다.
 *   BASE_URL=https://mood-receipt-dun.vercel.app pnpm test:e2e
 */

test("로그인하면 내 노트가 열린다", async ({ page, login }) => {
  await login();
  await page.goto("/notes");

  await expect(page.getByText("님의 노트")).toBeVisible();
  await expect(page.getByRole("link", { name: "영수증 작성" })).toBeVisible();
});

test("새로고침을 연타해도 깨지지 않는다", async ({ page, login }) => {
  await login();
  await page.goto("/notes");

  for (let i = 0; i < 10; i++) {
    await page.reload({ waitUntil: "domcontentloaded" });
  }

  // 연타 후에도 내용이 남아 있어야 한다 (깜빡임 후 빈 화면 방지)
  await expect(page.getByText("님의 노트")).toBeVisible();
});

test("없는 경로는 404 를 준다", async ({ page }) => {
  const res = await page.goto("/receipt/999");
  expect(res?.status()).toBe(404);
});

test("콘솔 에러 없이 로드된다", async ({ page, login }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));

  await login();
  await page.goto("/notes", { waitUntil: "networkidle" });

  expect(errors).toEqual([]);
});
