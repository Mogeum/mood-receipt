import { expect, test } from "@playwright/test";

/**
 * 파괴 테스트 — CLAUDE.md 의 필수 제출물 3번.
 * 로컬은 지연이 0ms 라 문제가 안 보이므로 배포본을 때린다.
 *   BASE_URL=https://mood-receipt-dun.vercel.app pnpm test:e2e
 */

test("내 노트 페이지가 영수증을 렌더한다", async ({ page }) => {
  await page.goto("/notes");
  await expect(page.getByText("네가 있는 곳에 늘 예술이")).toBeVisible();
  await expect(page.getByText("국립현대미술관")).toBeVisible();
});

test("새로고침을 연타해도 깨지지 않는다", async ({ page }) => {
  await page.goto("/notes");
  for (let i = 0; i < 10; i++) {
    await page.reload({ waitUntil: "domcontentloaded" });
  }
  // 연타 후에도 내용이 남아 있어야 한다 (깜빡임 후 빈 화면 방지)
  await expect(page.getByText("네가 있는 곳에 늘 예술이")).toBeVisible();
});

test("미구현 경로는 404 를 준다", async ({ page }) => {
  for (const path of ["/login", "/new", "/receipt/999"]) {
    const res = await page.goto(path);
    expect(res?.status(), `${path} 응답`).toBe(404);
  }
});

test("콘솔 에러 없이 로드된다", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/notes", { waitUntil: "networkidle" });
  expect(errors).toEqual([]);
});
