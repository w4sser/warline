/** Real browser captures of the menu UI at the three handoff phone sizes + desktop (review evidence). */
import { test, expect, type Page } from "@playwright/test";

const SIZES = [
  { w: 360, h: 640 },
  { w: 390, h: 844 },
  { w: 430, h: 932 },
];

async function noHorizontalScroll(page: Page) {
  const over = await page.evaluate(() => {
    const els = [document.documentElement, ...document.querySelectorAll(".ui-content, .ui-sheet__body")];
    return els.some((e) => e.scrollWidth > e.clientWidth + 1);
  });
  expect(over, "horizontal overflow").toBe(false);
}

for (const s of SIZES) {
  test(`menu captures ${s.w}x${s.h}`, async ({ page }) => {
    await page.setViewportSize({ width: s.w, height: s.h });
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page.getByTestId("tab-battle")).toHaveAttribute("aria-current", "page");
    await page.waitForTimeout(300);
    await noHorizontalScroll(page);
    await page.screenshot({ path: `docs/captures/ui/${s.w}x${s.h}_battle.png` });
    await page.getByTestId("mode").click();
    await expect(page.getByTestId("mode-sheet")).toBeVisible();
    await page.screenshot({ path: `docs/captures/ui/${s.w}x${s.h}_mode_sheet.png` });
    await page.getByTestId("mode-private").click();
    await page.keyboard.press("Escape");
    await page.getByTestId("battle").click();
    await expect(page.getByTestId("private-sheet")).toBeVisible();
    await page.screenshot({ path: `docs/captures/ui/${s.w}x${s.h}_private_sheet.png` });
    await page.keyboard.press("Escape");
    await page.getByTestId("tab-decks").click();
    await expect(page.getByTestId("deck-grid")).toBeVisible();
    await page.waitForTimeout(300);
    await noHorizontalScroll(page);
    await page.screenshot({ path: `docs/captures/ui/${s.w}x${s.h}_decks.png` });
    await page.getByTestId("library").scrollIntoViewIfNeeded();
    await page.locator(".ui-content").evaluate((e) => (e.scrollTop = e.scrollHeight));
    await page.waitForTimeout(200);
    await page.screenshot({ path: `docs/captures/ui/${s.w}x${s.h}_decks_library.png` });
    await page.getByTestId("lib-gepard").click();
    await expect(page.getByTestId("card-detail")).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: `docs/captures/ui/${s.w}x${s.h}_card_detail.png` });
    await page.keyboard.press("Escape");
    await page.getByTestId("tab-collection").click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `docs/captures/ui/${s.w}x${s.h}_collection.png` });
    await page.getByTestId("tab-shop").click();
    await page.screenshot({ path: `docs/captures/ui/${s.w}x${s.h}_shop.png` });
  });
}

test("desktop capture 1280x800", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.waitForTimeout(300);
  await page.screenshot({ path: "docs/captures/ui/desktop_1280x800_battle.png" });
  await page.getByTestId("tab-decks").click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: "docs/captures/ui/desktop_1280x800_decks.png" });
});

test("lobby (B05) capture 390x844 — real private room", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByTestId("mode").click();
  await page.getByTestId("mode-private").click();
  await page.keyboard.press("Escape");
  await page.getByTestId("battle").click();
  await page.getByTestId("create").click();
  await expect(page.getByTestId("room-code")).toBeVisible();
  await page.screenshot({ path: "docs/captures/ui/390x844_lobby.png" });
  await page.getByTestId("leave").click();
});
