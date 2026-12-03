import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      { test: { name: "unit", include: ["packages/*/test/**/*.test.ts", "apps/client/test/**/*.test.ts"], environment: "node" } },
      { test: { name: "net", include: ["apps/server/test/**/*.test.ts"], environment: "node", testTimeout: 30000, hookTimeout: 30000, fileParallelism: false } },
    ],
  },
});
