import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";


export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    // Playwright 의 E2E 테스트는 vitest 가 수집하지 않는다
    exclude: ["node_modules/**", ".next/**", "e2e/**"],
  },
  resolve: {
    alias: { "@": new URL(".", import.meta.url).pathname },
  },
});
