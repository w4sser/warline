import { test, expect } from "@playwright/test";

/** Captures the presentation-only V01 bench at phone size for side-by-side review with the target. */
test("V01 bench capture at 390x844", async ({ page }) => {
  await page.goto("/?bench=v01&perf&hq");
  await page.waitForFunction(() => (window as unknown as { __warline?: { stats(): { frames: number } } }).__warline?.stats().frames! > 30);
  await page.screenshot({ path: "docs/captures/v01_bench_390x844.png" });
  const stats = await page.evaluate(() => (window as unknown as { __warline: { stats(): unknown } }).__warline.stats());
  console.log("[v01 bench]", JSON.stringify(stats));
  expect(stats).toBeTruthy();
});

/** Stress bench: 41 units moving, sortie pass. SwiftShader numbers are NOT device performance. */
test("stress bench profile", async ({ page }) => {
  await page.goto("/?bench=stress&perf");
  await page.waitForFunction(() => (window as unknown as { __warline?: { stats(): { frames: number } } }).__warline?.stats().frames! > 60, undefined, { timeout: 90_000 });
  const stats = await page.evaluate(() => (window as unknown as { __warline: { stats(): unknown } }).__warline.stats());
  await page.screenshot({ path: "docs/captures/stress_bench_390x844.png" });
  console.log("[stress bench]", JSON.stringify(stats));
});

/** Effects review capture: explosion, muzzle flashes, debris on the V01 bench (presentation only). */
test("effects capture at 390x844", async ({ page }) => {
  await page.goto("/?bench=v01&hq");
  await page.waitForFunction(() => (window as unknown as { __warline?: { stats(): { frames: number } } }).__warline?.stats().frames! > 20);
  await page.evaluate(() => {
    const v = (window as unknown as { __warline: { view: { spawnBoom(x: number, z: number, s: number): void; spawnShot(x: number, y: number, z: number, tx: number, tz: number, w: number, c: number): void } } }).__warline.view;
    v.spawnBoom(0, -6.5, 1.3);
    v.spawnBoom(-3, -2.5, 0.9);
    v.spawnShot(-5.5, 0.9, -5, -5.5, 4, 0.12, 0xffd27a);
    v.spawnShot(5.5, 0.9, -6, 5.8, 3, 0.12, 0xffd27a);
  });
  await page.waitForTimeout(450);
  await page.screenshot({ path: "docs/captures/fx_bench_390x844.png" });
});

/** Animated infantry squads (Mixamo): rifle + anti-armor on the V01 bench, plus a zoomed review crop. */
test("animated squads capture", async ({ page }) => {
  await page.goto("/?bench=v01&hq");
  await page.waitForFunction(() => (window as unknown as { __warline?: { stats(): { frames: number } } }).__warline?.stats().frames! > 30);
  const rep = await page.evaluate(() => (window as unknown as { __warline: { assets(): { squads: string[]; animated: unknown[] } } }).__warline.assets());
  console.log("[squads]", JSON.stringify({ squads: rep.squads, animated: rep.animated }));
  expect(rep.squads).toEqual(expect.arrayContaining(["rifle", "antiarmor"]));
  await page.screenshot({ path: "docs/captures/squads_390x844.png" });
  await page.screenshot({ path: "docs/captures/squads_zoom_rifle.png", clip: { x: 60, y: 520, width: 160, height: 140 } });
  await page.screenshot({ path: "docs/captures/squads_zoom_antiarmor.png", clip: { x: 30, y: 200, width: 160, height: 140 } });
});
