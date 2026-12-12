import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/**
 * 카테고리별 커스텀 E2E.
 *
 * 카테고리에 따라 날짜 칸 이름이 바뀌고, 책은 기간을 받는다.
 * 만든 영수증은 끝나면 지운다 — 쌓이면 목록이 느려지고 다른 테스트를 방해한다.
 */

/** 테스트가 만든 영수증을 치운다. 실패를 삼키지 않는다 */
const removeReceipt = async (page: Page, baseURL: string, id: number) => {
  const res = await page.request.delete(`${baseURL}/api/receipts/${id}`);
  if (res.status() !== 204) {
    throw new Error(`영수증 ${id} 정리 실패 (${res.status()})`);
  }
};

const pick = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).click();

test("목록에서 책 영수증은 '읽은 기간' 과 기간을 보여준다", async ({
  page,
  login,
  seedReceipt,
  baseURL,
}) => {
  await login();
  // 오늘로 만들면 시작일이 매일 바뀌어 단정이 어렵다 — 종료일만 고정한다
  await seedReceipt("E2E 기간 있는 책", {
    slug: "book",
    endedAt: new Date().toISOString().slice(0, 10),
  });

  await page.goto("/notes");

  const card = page.getByLabel("E2E 기간 있는 책 영수증 열기");
  await expect(card).toBeVisible();
  await expect(card.getByText("읽은 기간")).toBeVisible();
});

test("빈 데이터: 기간이 없는 책은 하루로 그린다", async ({
  page,
  login,
  seedReceipt,
  baseURL,
}) => {
  await login();
  await seedReceipt("E2E 하루 책", { slug: "book" });

  await page.goto("/notes");

  const card = page.getByLabel("E2E 하루 책 영수증 열기");
  await expect(card.getByText("읽은 기간")).toBeVisible();
  // 기간 표기(~, 일)가 없어야 한다
  await expect(card.getByText(/~/)).toHaveCount(0);
});

test("등록 화면에서 카테고리를 바꾸면 날짜 칸 이름이 바뀐다", async ({
  page,
  login,
}) => {
  await login();
  await page.goto("/receipts/new");

  const form = page.getByRole("region", { name: /영수증 (작성|수정)/ });
  await expect(form.getByText("관람일")).toBeVisible();

  await pick(page, "책");
  await expect(form.getByText("읽은 기간")).toBeVisible();
  await expect(form.getByText("관람일")).toHaveCount(0);
});

test("책은 하루/기간을 골라 날짜 칸 수가 달라진다", async ({
  page,
  login,
}) => {
  await login();
  await page.goto("/receipts/new");
  await pick(page, "책");

  // 기본은 하루 — 날짜가 하나다
  await expect(page.getByText("읽은 날짜")).toBeVisible();
  await expect(page.getByText("종료 날짜")).toHaveCount(0);

  await pick(page, "기간");
  await expect(page.getByText("시작 날짜")).toBeVisible();
  await expect(page.getByText("종료 날짜")).toBeVisible();

  await pick(page, "하루");
  await expect(page.getByText("종료 날짜")).toHaveCount(0);
});

test("기간으로 발행하면 상세와 목록에 기간이 남는다", async ({
  page,
  login,
  baseURL,
}) => {
  await login();
  await page.goto("/receipts/new");

  await pick(page, "책");
  await pick(page, "기간");
  await page.getByLabel("제목").fill("E2E 기간 발행");
  // 책은 저자가 필수다 — 비우면 발행 버튼이 막힌다
  await page.getByLabel("저자").fill("E2E 저자");
  await page.getByLabel("감상").fill("기간으로 적었다");
  await page.getByRole("button", { name: "발행하기" }).click();

  await page.waitForURL("**/notes");

  const card = page.getByLabel("E2E 기간 발행 영수증 열기");
  await expect(card).toBeVisible();
  await expect(card.getByText("읽은 기간")).toBeVisible();

  // 상세에서도 기간으로 열린다.
  // 목록 카드가 DOM 에 남아 "읽은 기간" 이 여러 개 잡히므로 폼 안에서 찾는다
  await card.click();
  await page.waitForURL(/\/receipts\/\d+$/);
  const form = page.getByRole("region", { name: /영수증 (작성|수정)/ });
  await expect(form.getByText("읽은 기간")).toBeVisible();
  await expect(form.getByText("시작 날짜")).toBeVisible();
  await expect(form.getByText("종료 날짜")).toBeVisible();

  const id = Number(page.url().split("/").pop());
  await removeReceipt(page, baseURL ?? "", id);
});

test("기간을 안 쓰는 카테고리로 바꾸면 종료일이 붙지 않는다", async ({
  page,
  login,
  baseURL,
}) => {
  await login();
  await page.goto("/receipts/new");

  // 책 + 기간으로 켜둔 뒤 영화로 바꾼다
  await pick(page, "책");
  await pick(page, "기간");
  await pick(page, "영화");

  await expect(page.getByText("관람일")).toBeVisible();
  await expect(page.getByText("종료 날짜")).toHaveCount(0);

  await page.getByLabel("제목").fill("E2E 전환 영화");
  await page.getByLabel("감상").fill("기간이 붙으면 안 된다");
  await page.getByRole("button", { name: "발행하기" }).click();
  await page.waitForURL("**/notes");

  const card = page.getByLabel("E2E 전환 영화 영수증 열기");
  await expect(card.getByText("관람일")).toBeVisible();
  await expect(card.getByText(/~/)).toHaveCount(0);

  await card.click();
  await page.waitForURL(/\/receipts\/\d+$/);
  const id = Number(page.url().split("/").pop());
  await removeReceipt(page, baseURL ?? "", id);
});

test("콘솔 에러 없이 책 등록 화면이 뜬다", async ({ page, login }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));

  await login();
  await page.goto("/receipts/new", { waitUntil: "networkidle" });
  await pick(page, "책");
  await pick(page, "기간");

  expect(errors).toEqual([]);
});
