import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_IDENTITY_URL ?? "http://localhost:3001";

export default defineConfig({
  testDir: "./tests/e2e",
  // O fluxo depende da caixa de entrada compartilhada; paralelizar embaralha.
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  outputDir: "test-results/playwright",
  use: { baseURL, trace: "on-first-retry", screenshot: "only-on-failure" },
  webServer: process.env.PLAYWRIGHT_IDENTITY_URL
    ? undefined
    : {
        command: "npm run dev",
        url: `${baseURL}/login`,
        reuseExistingServer: !process.env.CI,
        // O E2E inteiro sai de um IP só; o limite de produção barraria os testes.
        env: { ...process.env, MAGIC_CODE_RATE_LIMIT: "500" },
        timeout: 180_000,
      },
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
  ],
});
