import { defineConfig, devices } from "@playwright/test";

const chromePath = process.env.CHROME_PATH ?? (process.platform === "linux" ? "/usr/bin/google-chrome" : undefined);
const SERVER_PORT = Number(process.env.E2E_SERVER_PORT ?? 2577);
const CLIENT_PORT = Number(process.env.E2E_CLIENT_PORT ?? 4177);

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  outputDir: "test-results",
  use: {
    baseURL: `http://127.0.0.1:${CLIENT_PORT}`,
    trace: "retain-on-failure",
    launchOptions: {
      ...(chromePath ? { executablePath: chromePath } : {}),
      // Software WebGL in headless CI. Frame timings here are NOT device performance.
      args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
    },
  },
  projects: [
    { name: "phone-390", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
  ],
  webServer: [
    {
      // Short regulation/overtime so a full bot match + rematch fits in a browser test.
      command: `PORT=${SERVER_PORT} HOST=127.0.0.1 WARLINE_TEST_HOOKS='{"regulationTicks":400,"overtimeTicks":100,"botReactionTicks":10}' npx tsx apps/server/src/main.ts`,
      url: `http://127.0.0.1:${SERVER_PORT}/health`,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: `npm run build -w @warline/client && npx vite preview --config apps/client/vite.config.ts apps/client --port ${CLIENT_PORT} --strictPort --host 127.0.0.1`,
      url: `http://127.0.0.1:${CLIENT_PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { VITE_SERVER_URL: `ws://127.0.0.1:${SERVER_PORT}` },
    },
  ],
});
