/** Collection + FTUE: starter cards unlocked, wiki page renders with sources, unlock all works. */
import { test, expect } from "@playwright/test";

test("collection: starter set, codex page, playtest unlock", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByTestId("bot")).toContainText("Easy"); // FTUE: first bot matches are easy
  await page.screenshot({ path: "docs/captures/menu_ftue.png" });
  await page.getByTestId("open-collection").click();
  await expect(page.getByTestId("collection")).toBeVisible();
  await expect(page.getByTestId("coll-viggen")).toHaveClass(/locked/);
  await expect(page.getByTestId("coll-strv121")).not.toHaveClass(/locked/);
  await page.screenshot({ path: "docs/captures/collection.png" });
  await page.getByTestId("coll-strv121").click();
  await expect(page.getByTestId("codex-page")).toContainText("Leopard 2A4");
  await expect(page.getByTestId("codex-page").locator(".sources a").first()).toHaveAttribute("href", /^https:\/\//);
  await page.screenshot({ path: "docs/captures/codex_strv121.png", fullPage: true });
  await page.getByLabel("Back").click();
  await page.getByText("Playtest: unlock all cards").click();
  await expect(page.getByTestId("coll-viggen")).not.toHaveClass(/locked/);
});
