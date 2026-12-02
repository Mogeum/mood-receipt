import { expect, test } from "./fixtures";

/**
 * Slow 3G 파괴 테스트.
 * CDP 로 네트워크를 조인다. chromium 전용.
 */
test("Slow 3G 에서도 노트가 끝까지 렌더된다", async ({
  page,
  browserName,
  login,
}) => {
  test.skip(browserName !== "chromium", "CDP 는 chromium 전용");

  await login();

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 400, // Slow 3G: RTT 400ms
    downloadThroughput: (500 * 1024) / 8, // 500kbps
    uploadThroughput: (500 * 1024) / 8,
  });

  const start = Date.now();
  await page.goto("/notes", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("님의 노트")).toBeVisible({ timeout: 30_000 });

  console.log(`Slow 3G 렌더 완료: ${Date.now() - start}ms`);
});
