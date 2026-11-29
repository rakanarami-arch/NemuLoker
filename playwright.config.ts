import { defineConfig } from "@playwright/test";
const origin = process.env.NEMU_TEST_ORIGIN || "http://127.0.0.1:3000";
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  use: {
    baseURL: origin,
    viewport: { width: 360, height: 780 },
    launchOptions: process.env.EDGE_PATH
      ? { executablePath: process.env.EDGE_PATH }
      : {},
  },
  webServer: {
    command: "npm run start",
    url: origin,
    reuseExistingServer: !process.env.CI,
  },
});
