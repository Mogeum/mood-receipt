import { expect, test } from "./fixtures";

/**
 * 영수증 목록(/notes) E2E.
 *
 * 테스트 계정에 영수증이 몇 장 쌓여 있을지는 환경마다 다르다.
 * 그래서 장수를 세지 않고, 필요한 테스트가 seedReceipt() 로 직접 만든다.
 *
 * 빈 상태 화면은 여기서 보지 않는다 — 계정을 비울 수 없고,
 * app/notes/__tests__/ReceiptGrid.test.tsx 가 이미 덮는다.
 */

test("로그인하면 내 영수증 목록이 열린다", async ({
  page,
  login,
  seedReceipt,
}) => {
  await login();
  await seedReceipt();
  await page.goto("/notes");

  await expect(page.getByText("님의 노트")).toBeVisible();
  await expect(page.locator("article").first()).toBeVisible();
  await expect(page.getByText("불러오지 못했습니다")).toHaveCount(0);
});

test("영수증 카드에 핵심 정보가 모두 들어 있다", async ({
  page,
  login,
  seedReceipt,
}) => {
  await login();
  await seedReceipt();
  await page.goto("/notes");

  const card = page.locator("article").first();
  await expect(card).toBeVisible();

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
  seedReceipt,
}) => {
  await login();
  /*
    카테고리를 섞어야 의미가 있다.
    저자(책)·품목(카페) 줄이 들어오면서 카드 내용 길이가 달라졌다 —
    같은 카테고리 두 장만 만들면 원래 높이가 같아서 어긋남을 못 잡는다.
  */
  await seedReceipt("높이-영화");
  await seedReceipt("높이-책", { slug: "book" });
  await seedReceipt("높이-카페", {
    slug: "cafe",
    menuItems: [
      { name: "아메리카노", quantity: 2 },
      { name: "소금빵", quantity: 1 },
      { name: "판도로", quantity: 1 },
      { name: "크루아상", quantity: 1 },
    ],
  });
  await page.goto("/notes");

  /*
    이 테스트가 만든 카드만 잰다.
    목록 전체를 재면 병렬로 도는 다른 테스트가 만든 영수증이 섞여
    간헐적으로 실패한다 — 반쯤 그려진 카드를 잴 수도 있다.
  */
  const titles = ["높이-영화", "높이-책", "높이-카페"];
  const heights: number[] = [];
  for (const title of titles) {
    const card = page.getByLabel(`${title} 영수증 열기`).locator("article");
    await expect(card).toBeVisible();
    heights.push(
      await card.evaluate((el) => Math.round(el.getBoundingClientRect().height)),
    );
  }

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
  await expect(page.getByRole("link", { name: "구글로 계속하기" })).toBeVisible();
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

test("남의 영수증이 비로그인 HTML 에 섞여 나가지 않는다", async ({
  request,
  baseURL,
}) => {
  // page.goto 로 받으면 로그인 리다이렉트가 일어나면서 본문이 버려진다.
  // ("No resource with given identifier found")
  // 요청만 보내 원본 HTML 을 그대로 읽는다
  const response = await request.get(`${baseURL}/notes`, {
    maxRedirects: 0,
  });
  const html = await response.text();

  expect(html).not.toContain("님의 노트");
  expect(html).not.toContain("MOOD RECEIPT");
  expect(html).not.toContain("아직 비어 있어요");
});

test("새로고침을 연타해도 목록이 깨지지 않는다", async ({
  page,
  login,
  seedReceipt,
}) => {
  await login();
  await seedReceipt();

  // 다른 테스트가 같은 계정에 영수증을 넣으므로 장수는 고정할 수 없다.
  // 연타 뒤에도 "그려지긴 한다" 를 본다 — 깜빡임 후 빈 화면·실패 문구 방지
  await page.goto("/notes");
  await expect(page.locator("article").first()).toBeVisible();

  for (let i = 0; i < 10; i++) {
    await page.reload({ waitUntil: "domcontentloaded" });
  }

  await expect(page.getByText("님의 노트")).toBeVisible();
  await expect(page.locator("article").first()).toBeVisible();
  await expect(page.getByText("아직 비어 있어요")).toHaveCount(0);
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
