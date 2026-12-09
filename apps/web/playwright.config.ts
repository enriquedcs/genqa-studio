import { defineConfig, devices } from "@playwright/test";

/**
 * E2E tests of GenQA Studio itself. The app runs with the mock provider,
 * so the tests are deterministic and need no API key.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    env: { GENQA_PROVIDER: "mock", GENQA_MOCK_DELAY_MS: "50" },
  },
});
