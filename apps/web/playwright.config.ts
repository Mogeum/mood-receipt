import { defineConfig, devices } from "@playwright/test";

/**
 * E2E 테스트 대상은 BASE_URL 로 바꿀 수 있다.
 * - 로컬: 자동으로 dev 서버를 띄운다
 * - Preview 파괴 테스트: BASE_URL=https://... 로 배포본을 때린다
 */
const baseURL = process.env.BASE_URL ?? "http://localhost:3000";
const isRemote = Boolean(process.env.BASE_URL);

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    // Slow 3G 파괴 테스트용. 느린 네트워크를 흉내낸다.
    {
      name: "slow3g",
      use: { ...devices["Desktop Chrome"] },
      testMatch: /.*\.slow\.spec\.ts/,
    },
  ],
  // dev 가 아니라 build + start 를 쓴다.
  // cacheComponents 의 프리렌더는 프로덕션 빌드에서만 동작하므로
  // dev 로 테스트하면 인증 리다이렉트 버그를 놓친다.
  webServer: isRemote
    ? undefined
    : {
        command: "pnpm build && pnpm start",
        url: baseURL,
        reuseExistingServer: true,
        timeout: 120_000,
      },
});
