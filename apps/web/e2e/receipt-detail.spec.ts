import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/**
 * 영수증 상세·수정·삭제 E2E.
 *
 * 테스트마다 자기 영수증을 만든다 — 남의 테스트가 지운 것을 붙잡지 않는다.
 */

/**
 * 제목 입력칸.
 *
 * 목록 카드 링크의 aria-label 이 "<제목> 영수증 열기" 라서,
 * 영수증 제목에 "제목" 이 들어가면 getByLabel("제목") 이 링크도 잡는다.
 * 입력 요소로 좁힌다.
 */
const titleInput = (page: Page) => page.locator('textarea[aria-label="제목"]');

test("목록에서 카드를 누르면 상세가 열린다", async ({
  page,
  login,
  seedReceipt,
}) => {
  await login();
  const made = await seedReceipt("목록에서 누를 영수증");

  await page.goto("/notes");
  await page.locator(`li a[href="/receipts/${made.id}"]`).click();

  await expect(page).toHaveURL(new RegExp(`/receipts/${made.id}$`));
  await expect(titleInput(page)).toHaveValue(made.title);
});

test("상세는 읽기로 열린다 — 실수로 고칠 수 없다", async ({
  page,
  login,
  seedReceipt,
}) => {
  await login();
  const made = await seedReceipt("읽기 전용 확인");
  await page.goto(`/receipts/${made.id}`);

  await expect(page.getByRole("button", { name: "수정하기" })).toBeVisible();
  await expect(page.getByRole("button", { name: "저장하기" })).toHaveCount(0);

  // 입력창에 타이핑해도 값이 바뀌지 않는다
  await titleInput(page).click();
  await page.keyboard.type("몰래 고치기");
  await expect(titleInput(page)).toHaveValue(made.title);
});

test("수정해서 저장하면 값이 바뀐다", async ({
  page,
  login,
  seedReceipt,
}) => {
  await login();
  const made = await seedReceipt("고치기 전 제목");
  await page.goto(`/receipts/${made.id}`);

  await page.getByRole("button", { name: "수정하기" }).click();
  await titleInput(page).fill("고친 뒤 제목");
  await page.getByRole("button", { name: "저장하기" }).click();

  // 저장이 끝나면 다시 읽기로 돌아온다
  await expect(page.getByRole("button", { name: "수정하기" })).toBeVisible();
  await expect(titleInput(page)).toHaveValue("고친 뒤 제목");

  // 새로고침해도 남아 있어야 진짜 저장된 것이다
  await page.reload();
  await expect(titleInput(page)).toHaveValue("고친 뒤 제목");
});

test("수정을 취소하면 고치던 값이 사라진다", async ({
  page,
  login,
  seedReceipt,
}) => {
  await login();
  const made = await seedReceipt("취소 확인용");
  await page.goto(`/receipts/${made.id}`);

  await page.getByRole("button", { name: "수정하기" }).click();
  await titleInput(page).fill("버려질 제목");
  await page.getByRole("button", { name: "취소" }).click();

  await expect(titleInput(page)).toHaveValue(made.title);

  await page.reload();
  await expect(titleInput(page)).toHaveValue(made.title);
});

test("에러 응답: 제목을 비우고 저장하면 막는다", async ({
  page,
  login,
  seedReceipt,
}) => {
  await login();
  const made = await seedReceipt("검증 확인용");
  await page.goto(`/receipts/${made.id}`);

  await page.getByRole("button", { name: "수정하기" }).click();
  await titleInput(page).fill("");
  await page.getByRole("button", { name: "저장하기" }).click();

  await expect(page.getByText("제목을 입력해주세요")).toBeVisible();
  // 수정 상태에 머문다
  await expect(page.getByRole("button", { name: "저장하기" })).toBeVisible();
});

test("삭제는 확인을 거친다", async ({ page, login, seedReceipt }) => {
  await login();
  const made = await seedReceipt("삭제 확인용");
  await page.goto(`/receipts/${made.id}`);

  await page.getByRole("button", { name: "이 영수증 삭제" }).click();

  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(made.title);

  // 취소하면 지워지지 않는다
  await page.getByRole("button", { name: "취소" }).click();
  await expect(dialog).toHaveCount(0);

  await page.reload();
  await expect(titleInput(page)).toHaveValue(made.title);
});

test("삭제하면 목록에서 사라지고 상세는 404 가 된다", async ({
  page,
  login,
  seedReceipt,
}) => {
  await login();
  const made = await seedReceipt("지워질 영수증");
  await page.goto(`/receipts/${made.id}`);

  await page.getByRole("button", { name: "이 영수증 삭제" }).click();
  await page.getByRole("button", { name: /^삭제$/ }).click();

  // 지운 영수증 화면에 남아 있을 수 없다
  await page.waitForURL("**/notes");
  await expect(
    page.locator(`li a[href="/receipts/${made.id}"]`),
  ).toHaveCount(0);

  await page.goto(`/receipts/${made.id}`);
  await expect(
    page.getByText("영수증을 찾을 수 없습니다"),
  ).toBeVisible();
});

test("빈 데이터: 없는 영수증은 찾을 수 없다고 알려준다", async ({
  page,
  login,
}) => {
  await login();
  await page.goto("/receipts/999999");

  await expect(page.getByText("영수증을 찾을 수 없습니다")).toBeVisible();
  await expect(page.getByRole("link", { name: "내 노트로" })).toHaveAttribute(
    "href",
    "/notes",
  );
});

test("빈 데이터: 숫자가 아닌 id 도 같은 화면이다", async ({ page, login }) => {
  await login();
  await page.goto("/receipts/abc");

  await expect(page.getByText("영수증을 찾을 수 없습니다")).toBeVisible();
});

test("권한 없음: 비로그인으로 상세에 들어가면 로그인 화면으로 보낸다", async ({
  page,
}) => {
  await page.goto("/receipts/1");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("link", { name: "구글로 계속하기" })).toBeVisible();
});

test("권한 없음: 위조한 토큰으로는 상세를 볼 수 없다", async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: "token", value: "fake.jwt.nope", url: baseURL ?? "" },
  ]);

  await page.goto("/receipts/1");

  await expect(page).toHaveURL(/\/login$/);
});

test("영수증 내용이 비로그인 HTML 에 섞여 나가지 않는다", async ({
  request,
  baseURL,
}) => {
  // page.goto 로 받으면 로그인 리다이렉트가 본문을 버린다
  const response = await request.get(`${baseURL}/receipts/1`, {
    maxRedirects: 0,
  });
  const html = await response.text();

  expect(html).not.toContain("수정하기");
  expect(html).not.toContain("이 영수증 삭제");
});

test("콘솔 에러 없이 상세가 뜬다", async ({ page, login, seedReceipt }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));

  await login();
  const made = await seedReceipt("콘솔 확인용");
  await page.goto(`/receipts/${made.id}`, { waitUntil: "networkidle" });

  expect(errors).toEqual([]);
});
