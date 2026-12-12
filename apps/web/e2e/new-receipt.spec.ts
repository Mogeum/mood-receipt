import { expect, test } from "./fixtures";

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

test("발행 후 다시 작성하면 모든 칸이 비어 있다", async ({
  page,
  login,
  baseURL,
}) => {
  await login();
  await page.goto("/receipts/new");

  // 전용 칸까지 채운다 — 책으로 바꿔 저자·기간을 넣는다
  await page.getByRole("button", { name: "책" }).click();
  await page.getByRole("button", { name: "기간" }).click();
  await page.getByLabel("저자").fill("한강");
  await page.getByLabel("제목").fill("재현용 첫 영수증");
  await page.getByLabel("장소").fill("문학동네");
  await page.getByLabel("감상").fill("첫 감상");
  await page.getByRole("button", { name: "발행하기" }).click();
  await page.waitForURL("**/notes");

  await page.getByRole("link", { name: "영수증 작성" }).first().click();
  await page.waitForURL("**/receipts/new");

  // 글자 칸이 전부 비어 있다
  await expect(page.getByLabel("제목")).toHaveValue("");
  await expect(page.getByLabel("감상")).toHaveValue("");
  await expect(page.getByLabel("장소")).toHaveValue("");

  // 카테고리가 첫 번째(영화)로 돌아가 저자·기간 칸이 없다.
  // 목록 카드가 DOM 에 남아 "관람일" 이 여러 개 잡히므로 폼 안에서 찾는다
  const form = page.getByRole("region", { name: "영수증 작성" });
  await expect(form.getByLabel("저자")).toHaveCount(0);
  await expect(form.getByText("종료 날짜")).toHaveCount(0);
  await expect(form.getByText("관람일")).toBeVisible();

  const list = await page.request.get(`${baseURL}/api/receipts`);
  const rows = (await list.json()) as { id: number; title: string }[];
  for (const r of rows.filter((x) => x.title === "재현용 첫 영수증")) {
    await page.request.delete(`${baseURL}/api/receipts/${r.id}`);
  }
});
