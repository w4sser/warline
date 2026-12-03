import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

const glb = readFileSync("tests/fixtures/strv121_test.glb");
const manifest = (path: string) => JSON.stringify({ version: 1, units: { strv121: { path, yawDeg: 90 } } });

test("GLB pipeline: imported Strv 121 replaces greybox (fitted, named nodes)", async ({ page }) => {
  await page.route("**/models/manifest.json", (r) => r.fulfill({ contentType: "application/json", body: manifest("models/test/strv121.glb") }));
  await page.route("**/models/test/strv121.glb", (r) => r.fulfill({ contentType: "model/gltf-binary", body: glb }));
  await page.goto("/?bench=v01&hq");
  await page.waitForFunction(() => (window as any).__warline?.assets().loaded.length > 0);
  await page.waitForTimeout(600);
  const rep = await page.evaluate(() => (window as any).__warline.assets());
  expect(rep.loaded[0].id).toBe("strv121");
  expect(rep.loaded[0].triangles).toBeGreaterThan(50);
  await page.screenshot({ path: "docs/captures/glb_pipeline_test_390x844.png" });
});

test("GLB pipeline: broken asset falls back to greybox without breaking the scene", async ({ page }) => {
  await page.route("**/models/manifest.json", (r) => r.fulfill({ contentType: "application/json", body: manifest("models/missing/strv121.glb") }));
  await page.goto("/?bench=v01");
  await page.waitForFunction(() => Object.keys((window as any).__warline?.assets().failed ?? {}).length > 0);
  const frames0 = await page.evaluate(() => (window as any).__warline.stats().frames);
  await page.waitForTimeout(800);
  const frames1 = await page.evaluate(() => (window as any).__warline.stats().frames);
  expect(frames1).toBeGreaterThan(frames0);
});
