import { expect, test } from "@playwright/test";

/** Owner 2026-12-05: on a 393×852 iPhone the mode sheet showed only its header; the options were off-screen. */
for (const vp of [{ width: 393, height: 852 }, { width: 375, height: 667 }, { width: 393, height: 700 }]) {
  test(`mode sheet fits on screen ${vp.width}x${vp.height}`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.goto("/");
    await page.getByTestId("mode").click();
    const sheet = page.getByTestId("mode-sheet");
    await expect(sheet).toBeVisible();
    await page.waitForTimeout(400);
    const box = (await sheet.boundingBox())!;
    await page.screenshot({ path: `test-results/mode-sheet-${vp.width}x${vp.height}.png` });
    expect(box.y, "sheet top on screen").toBeGreaterThanOrEqual(0);
    expect(box.y + box.height, "sheet bottom on screen").toBeLessThanOrEqual(vp.height + 1);
    // every option reachable (scrolled into view inside the sheet if needed)
    const opts = sheet.locator("[data-testid^='mode-']:not([data-testid='mode-sheet'])");
    for (let i = 0; i < (await opts.count()); i++) {
      await opts.nth(i).scrollIntoViewIfNeeded();
      const b = (await opts.nth(i).boundingBox())!;
      expect(b.y + b.height).toBeLessThanOrEqual(vp.height + 1);
    }
  });
}
