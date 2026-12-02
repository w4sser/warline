import { test, expect } from "@playwright/test";

/** Captures the presentation-only V01 bench at phone size for side-by-side review with the target. */
test("V01 bench capture at 390x844", async ({ page }) => {
  await page.goto("/?bench=v01&perf");
  await page.waitForFunction(() => (window as unknown as { __warline?: { stats(): { frames: number } } }).__warline?.stats().frames! > 30);
  await page.screenshot({ path: "docs/captures/v01_bench_390x844.png" });
  const stats = await page.evaluate(() => (window as unknown as { __warline: { stats(): unknown } }).__warline.stats());
  console.log("[v01 bench]", JSON.stringify(stats));
  expect(stats).toBeTruthy();
});

/** Stress bench: 41 units moving, sortie pass. SwiftShader numbers are NOT device performance. */
test("stress bench profile", async ({ page }) => {
  await page.goto("/?bench=stress&perf");
  await page.waitForFunction(() => (window as unknown as { __warline?: { stats(): { frames: number } } }).__warline?.stats().frames! > 120, undefined, { timeout: 30_000 });
  const stats = await page.evaluate(() => (window as unknown as { __warline: { stats(): unknown } }).__warline.stats());
  await page.screenshot({ path: "docs/captures/stress_bench_390x844.png" });
  console.log("[stress bench]", JSON.stringify(stats));
});
