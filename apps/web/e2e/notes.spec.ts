import { expect, test } from "./fixtures";

/**
 * 영수증 목록(/notes) E2E.
 *
 * 테스트 계정에 영수증이 몇 장인지는 환경마다 다르다.
 * 그래서 "몇 장" 이 아니라 "목록이거나 빈 상태, 둘 중 하나" 를 검증한다.
 */

test("로그인하면 내 영수증 목록이 열린다", async ({ page, login }) => {
  await login();
  await page.goto("/notes");

  await expect(page.getByText("님의 노트")).toBeVisible();

  // 영수증이 있으면 카드가, 없으면 빈 상태가 보여야 한다.
  // 둘 다 안 보이면 조회에 실패한 것이다
  const cards = page.locator("article");
  const empty = page.getByText("아직 비어 있어요");

  const count = await cards.count();
  if (count > 0) {
    await expect(cards.first()).toBeVisible();
    await expect(empty).toHaveCount(0);
  } else {
    await expect(empty).toBeVisible();
  }

  // 어느 쪽이든 실패 문구는 뜨면 안 된다
  await expect(page.getByText("불러오지 못했습니다")).toHaveCount(0);
});

test("빈 데이터: 영수증이 없으면 작성 화면으로 보내준다", async ({
  page,
  login,
}) => {
  await login();
  await page.goto("/notes");

  const empty = page.getByText("아직 비어 있어요");
  test.skip(
    (await empty.count()) === 0,
    "이 계정에는 영수증이 있어 빈 상태를 볼 수 없다",
  );

  const cta = page
    .getByRole("link", { name: "영수증 작성" })
    .filter({ hasNot: page.locator("header *") })
    .last();
  await expect(cta).toHaveAttribute("href", "/receipts/new");
});

test("영수증 카드에 핵심 정보가 모두 들어 있다", async ({ page, login }) => {
  await login();
  await page.goto("/notes");

  const card = page.locator("article").first();
  test.skip((await page.locator("article").count()) === 0, "영수증이 없다");

  // 제목 / 관람일 / 장소 / 별점 / 영수증 번호
  await expect(card.locator("h2")).not.toBeEmpty();
  await expect(card.getByText("관람일")).toBeVisible();
  await expect(card.getByText("장소")).toBeVisible();
  await expect(card.getByRole("img", { name: /별점 .*점/ })).toBeVisible();
  await expect(card.getByText(/No\. \d{6}/)).toBeVisible();
});

test("카드 높이가 모두 같아 그리드가 어긋나지 않는다", async ({
  page,
  login,
}) => {
  await login();
  await page.goto("/notes");

  const cards = page.locator("article");
  test.skip((await cards.count()) < 2, "카드가 2장 미만이면 비교할 수 없다");

  const heights = await cards.evaluateAll((els) =>
    els.map((el) => Math.round(el.getBoundingClientRect().height)),
  );

  // 기울임(rotate) 때문에 몇 px 차이는 난다
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(6);
});

test("좁은 화면에서도 가로 스크롤이 생기지 않는다", async ({ page, login }) => {
  await login();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/notes");

  await expect(page.getByText("님의 노트")).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

test("권한 없음: 비로그인으로 /notes 직접 접근하면 로그인 화면으로 보낸다", async ({
  page,
}) => {
  await page.goto("/notes");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("link", { name: "구글로 로그인" })).toBeVisible();
});

test("권한 없음: 위조한 토큰으로는 목록을 볼 수 없다", async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: "token", value: "fake.jwt.nope", url: baseURL ?? "" },
  ]);

  await page.goto("/notes");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator("article")).toHaveCount(0);
});

test("남의 영수증이 비로그인 HTML 에 섞여 나가지 않는다", async ({ page }) => {
  const response = await page.goto("/notes");
  const html = (await response?.text()) ?? "";

  expect(html).not.toContain("님의 노트");
  expect(html).not.toContain("MOOD RECEIPT");
  expect(html).not.toContain("아직 비어 있어요");
});

test("새로고침을 연타해도 목록이 깨지지 않는다", async ({ page, login }) => {
  await login();
  await page.goto("/notes");

  const before = await page.locator("article").count();

  for (let i = 0; i < 10; i++) {
    await page.reload({ waitUntil: "domcontentloaded" });
  }

  await expect(page.getByText("님의 노트")).toBeVisible();
  await expect(page.locator("article")).toHaveCount(before);
  await expect(page.getByText("불러오지 못했습니다")).toHaveCount(0);
});

test("콘솔 에러 없이 목록이 뜬다", async ({ page, login }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));

  await login();
  await page.goto("/notes", { waitUntil: "networkidle" });

  expect(errors).toEqual([]);
});
