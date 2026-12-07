import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/**
 * 이메일 회원가입·로그인 E2E.
 *
 * 테스트마다 새 계정을 만들고 끝나면 지운다 —
 * DELETE /auth/dev-user (운영에서는 404)
 */

/** 매번 다른 이메일. 테스트가 서로 부딪히지 않는다 */
const newEmail = (tag: string) =>
  `e2e-${Date.now()}-${tag}@mood-receipt.local`;

/**
 * 비밀번호 칸.
 *
 * "비밀번호 보기" 버튼의 aria-label 이 "비밀번호" 를 포함해서
 * getByLabel("비밀번호") 는 버튼까지 잡는다. 입력 요소로 좁힌다.
 */
const passwordInput = (page: Page) =>
  page.locator('form input[autocomplete$="password"]');

/** 화면으로 로그인한다. 뒷정리에 쓸 쿠키를 받기 위해서도 쓴다 */
const signIn = async (page: Page, email: string) => {
  await page.goto("/login");
  await page.getByRole("textbox", { name: "이메일" }).fill(email);
  await passwordInput(page).fill("secret123");
  await page.getByRole("button", { name: "로그인" }).click();
  await page.waitForURL("**/notes");
};

/**
 * 테스트가 만든 계정을 치운다. 쿠키에 담긴 토큰으로 자기 자신만 지운다.
 *
 * `page.request` 를 쓰는 이유: `request` 픽스처는 브라우저 쿠키를
 * 공유하지 않아 401 이 난다.
 * 실패를 삼키지 않는다 — 조용히 넘어가면 계정이 쌓이는 걸 모른다.
 */
const cleanup = async (page: Page, baseURL: string) => {
  const res = await page.request.delete(`${baseURL}/api/auth/dev-user`);
  if (res.status() !== 204) {
    throw new Error(
      `테스트 계정 정리 실패 (${res.status()}): ${await res.text()}`,
    );
  }
};

test("회원가입하면 바로 로그인되어 내 노트로 간다", async ({
  page,
  request,
  baseURL,
}) => {
  const email = newEmail("signup");

  await page.goto("/signup");
  await page.getByRole("textbox", { name: "이름" }).fill("가입 테스트");
  await page.getByRole("textbox", { name: "이메일" }).fill(email);
  await passwordInput(page).fill("secret123");
  await page.getByRole("button", { name: "가입하기" }).click();

  await page.waitForURL("**/notes");
  await expect(page.getByText("가입 테스트님의 노트")).toBeVisible();

  await cleanup(page, baseURL ?? "");
});

test("가입한 계정으로 다시 로그인할 수 있다", async ({
  page,
  request,
  baseURL,
}) => {
  const email = newEmail("login");

  // 화면을 거치지 않고 만든다 — 이 테스트가 보려는 건 로그인이다
  await request.post(`${baseURL}/api/auth/signup`, {
    data: { email, password: "secret123", name: "로그인 테스트" },
  });

  await signIn(page, email);
  await expect(page.getByText("로그인 테스트님의 노트")).toBeVisible();

  await cleanup(page, baseURL ?? "");
});

test("로그인하면 영수증을 쓸 수 있다", async ({ page, request, baseURL }) => {
  const email = newEmail("write");

  await request.post(`${baseURL}/api/auth/signup`, {
    data: { email, password: "secret123", name: "작성 테스트" },
  });

  await signIn(page, email);

  // 이메일 계정도 구글 계정과 똑같이 쓸 수 있어야 한다
  await page.getByRole("link", { name: "영수증 작성" }).first().click();
  await page.waitForURL("**/receipts/new");
  await expect(page.getByRole("button", { name: "발행하기" })).toBeVisible();

  await cleanup(page, baseURL ?? "");
});

test("에러 응답: 이미 가입된 이메일은 막는다", async ({
  page,
  request,
  baseURL,
}) => {
  const email = newEmail("dup");

  await request.post(`${baseURL}/api/auth/signup`, {
    data: { email, password: "secret123", name: "먼저" },
  });

  await page.goto("/signup");
  await page.getByRole("textbox", { name: "이름" }).fill("나중");
  await page.getByRole("textbox", { name: "이메일" }).fill(email);
  await passwordInput(page).fill("secret123");
  await page.getByRole("button", { name: "가입하기" }).click();

  await expect(page.getByText("이미 가입된 이메일입니다")).toBeVisible();
  await expect(page).toHaveURL(/\/signup$/);

  // 화면은 가입에 실패했으므로 로그인돼 있지 않다. 먼저 만든 계정으로 들어가 지운다
  await signIn(page, email);
  await cleanup(page, baseURL ?? "");
});

test("에러 응답: 비밀번호가 틀리면 들어가지 못한다", async ({
  page,
  request,
  baseURL,
}) => {
  const email = newEmail("wrongpw");

  await request.post(`${baseURL}/api/auth/signup`, {
    data: { email, password: "secret123", name: "틀린 비번" },
  });

  await page.goto("/login");
  await page.getByRole("textbox", { name: "이메일" }).fill(email);
  await passwordInput(page).fill("wrongwrong");
  await page.getByRole("button", { name: "로그인" }).click();

  await expect(
    page.getByText("이메일 또는 비밀번호가 올바르지 않습니다"),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);

  // 로그인에 실패했으므로 쿠키가 없다. 맞는 비밀번호로 들어가 지운다
  await signIn(page, email);
  await cleanup(page, baseURL ?? "");
});

test("에러 응답: 없는 계정과 틀린 비밀번호를 구분해 알려주지 않는다", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByRole("textbox", { name: "이메일" }).fill("nobody@nowhere.kr");
  await passwordInput(page).fill("secret123");
  await page.getByRole("button", { name: "로그인" }).click();

  // 어떤 이메일이 가입돼 있는지 알아낼 수 없어야 한다
  await expect(
    page.getByText("이메일 또는 비밀번호가 올바르지 않습니다"),
  ).toBeVisible();
});

test("빈 데이터: 아무것도 안 넣고 누르면 서버로 보내지 않는다", async ({
  page,
}) => {
  let requested = false;
  page.on("request", (r) => {
    if (r.url().includes("/api/auth/login")) requested = true;
  });

  await page.goto("/login");
  await page.getByRole("button", { name: "로그인" }).click();

  await expect(page.getByText("이메일을 입력해주세요")).toBeVisible();
  expect(requested).toBe(false);
});

test("에러 응답: 짧은 비밀번호는 가입 요청을 보내지 않는다", async ({
  page,
}) => {
  let requested = false;
  page.on("request", (r) => {
    if (r.url().includes("/api/auth/signup")) requested = true;
  });

  await page.goto("/signup");
  await page.getByRole("textbox", { name: "이름" }).fill("짧은 비번");
  await page.getByRole("textbox", { name: "이메일" }).fill("short@test.local");
  await passwordInput(page).fill("1234567");
  await page.getByRole("button", { name: "가입하기" }).click();

  await expect(page.getByText("비밀번호는 8자 이상이어야 합니다")).toBeVisible();
  expect(requested).toBe(false);
});

test("비밀번호 보기 버튼으로 입력한 값을 확인할 수 있다", async ({ page }) => {
  await page.goto("/login");
  const input = passwordInput(page);
  await input.fill("secret123");

  await expect(input).toHaveAttribute("type", "password");

  await page.getByRole("button", { name: "비밀번호 보기" }).click();
  await expect(input).toHaveAttribute("type", "text");
  await expect(input).toHaveValue("secret123");

  await page.getByRole("button", { name: "비밀번호 숨기기" }).click();
  await expect(input).toHaveAttribute("type", "password");
});

test("로그인과 회원가입 화면을 오갈 수 있다", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "회원가입" }).click();
  await page.waitForURL("**/signup");
  await expect(page.getByRole("button", { name: "가입하기" })).toBeVisible();

  await page.getByRole("link", { name: "로그인" }).click();
  await page.waitForURL("**/login");
  await expect(page.getByRole("button", { name: "로그인" })).toBeVisible();
});

test("구글 로그인 경로는 그대로 있다", async ({ page }) => {
  await page.goto("/login");

  // fetch 로는 동의 화면에 갈 수 없어 전체 페이지 이동이어야 한다
  await expect(
    page.getByRole("link", { name: "구글로 계속하기" }),
  ).toHaveAttribute("href", "/auth/google");
});

test("권한 없음: 비로그인 HTML 에 로그인한 사용자 정보가 섞이지 않는다", async ({
  request,
  baseURL,
}) => {
  const response = await request.get(`${baseURL}/login`, { maxRedirects: 0 });
  const html = await response.text();

  expect(html).not.toContain("님의 노트");
  expect(html).not.toContain("로그아웃");
});

test("콘솔 에러 없이 로그인 화면이 뜬다", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/login", { waitUntil: "networkidle" });
  await page.goto("/signup", { waitUntil: "networkidle" });

  expect(errors).toEqual([]);
});
