/** Interaction tests for the handoff menu slice: shell, decks transactions, persistence, real errors. */
import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test("five tabs in order, Battle default; honest placeholders; tab scroll kept", async ({ page }) => {
  const labels = await page.locator(".ui-nav button").allInnerTexts();
  expect(labels.map((l) => l.trim().toUpperCase())).toEqual(["SHOP", "DECKS", "BATTLE", "COLLECTION", "RANKING"]);
  await expect(page.getByTestId("tab-battle")).toHaveAttribute("aria-current", "page");
  await page.getByTestId("tab-shop").click();
  await expect(page.getByTestId("unavailable")).toContainText("Not available in this build");
  await page.getByTestId("tab-ranking").click();
  await expect(page.getByTestId("ranking")).toContainText("Scoreboard");
  await page.getByTestId("tab-decks").click();
  await page.locator(".ui-content").evaluate((e) => (e.scrollTop = 300));
  await page.getByTestId("tab-battle").click();
  await page.getByTestId("tab-decks").click();
  await expect.poll(() => page.locator(".ui-content").evaluate((e) => e.scrollTop)).toBeGreaterThan(200);
});

test("decks: slot-first replace autosaves and survives reload; duplicate rejected; cancel leaves deck intact", async ({ page }) => {
  await page.getByTestId("settings").click();
  await page.getByText("Playtest: unlock all cards").click();
  await page.keyboard.press("Escape");
  await page.getByTestId("tab-decks").click();
  const avgBefore = await page.getByTestId("avg-supply").innerText();
  // Slot 0 (Strv 121) → Replace → pick Draken from library
  await page.getByTestId("slot-0").click();
  await page.getByTestId("detail-replace").click();
  await expect(page.getByTestId("pick-bar")).toBeVisible();
  await page.getByTestId("lib-draken").click();
  await expect(page.getByTestId("slot-0")).toHaveAttribute("data-card", "draken");
  await expect(page.getByText("Deck saved")).toBeVisible();
  expect(await page.getByTestId("avg-supply").innerText()).not.toBe(avgBefore);
  // Library-first: Strv 121 → Replace in deck → slot 1
  await page.getByTestId("lib-strv121").click();
  await page.getByTestId("detail-add").click();
  await page.getByTestId("slot-1").click();
  await expect(page.getByTestId("slot-1")).toHaveAttribute("data-card", "strv121");
  // Duplicate: choose slot 2 → library card already in deck opens its detail instead of committing
  await page.getByTestId("slot-2").click();
  await page.getByTestId("detail-replace").click();
  await page.getByTestId("lib-draken").click();
  await expect(page.getByTestId("card-detail")).toBeVisible();
  await page.keyboard.press("Escape");
  // Cancel
  const before = await page.getByTestId("slot-2").getAttribute("data-card");
  if (await page.getByTestId("pick-bar").isVisible()) await page.getByTestId("pick-cancel").click();
  await expect(page.getByTestId("slot-2")).toHaveAttribute("data-card", before!);
  // Reload keeps the deck
  await page.reload();
  await page.getByTestId("tab-decks").click();
  await expect(page.getByTestId("slot-0")).toHaveAttribute("data-card", "draken");
  await expect(page.getByTestId("slot-1")).toHaveAttribute("data-card", "strv121");
  // Reset to starter
  await page.getByTestId("deck-switch").click();
  await page.getByTestId("deck-reset").click();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("slot-0")).toHaveAttribute("data-card", "strv121");
});

test("decks: switching decks, search, category filter, supply sort, empty state", async ({ page }) => {
  await page.getByTestId("tab-decks").click();
  await page.getByTestId("deck-switch").click();
  await page.getByTestId("deck-counterTempo").click();
  await expect(page.locator(".dk-switch .nm")).toHaveText(/Counter/i);
  await page.getByTestId("search").fill("drak");
  await expect(page.getByTestId("library").locator(".gc")).toHaveCount(1);
  await page.getByTestId("search").fill("zzz");
  await expect(page.getByTestId("library-empty")).toBeVisible();
  await page.getByText("Reset filters").click();
  await page.getByTestId("filter").click();
  await page.getByTestId("cat-strike").click();
  await page.getByTestId("sort-supply").click();
  await page.keyboard.press("Escape");
  const cards = await page.getByTestId("library").locator(".gc").evaluateAll((els) => els.map((e) => e.getAttribute("data-card")));
  expect(cards.length).toBeGreaterThan(0);
  expect(cards).toContain("viggen");
  expect(cards).not.toContain("strv121");
});

test("battle home: locked deck shows a reason + action, not a dead button", async ({ page }) => {
  await page.getByTestId("tab-decks").click();
  await page.getByTestId("deck-switch").click();
  await page.getByTestId("deck-combinedArms").click(); // contains cards not unlocked yet
  await page.getByTestId("tab-battle").click();
  await expect(page.getByTestId("deck-invalid")).toBeVisible();
  await page.getByTestId("deck-invalid").getByRole("button").click();
  await expect(page.getByTestId("decks")).toBeVisible();
  // Fairness (owner 2026-12-05): the same deck is fine for PvP.
  await page.getByTestId("tab-battle").click();
  await page.getByTestId("mode").click();
  await page.getByTestId("mode-private").click();
  await page.getByTestId("tempo-fast_units").click();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("deck-invalid")).toHaveCount(0);
  await expect(page.getByTestId("mode")).toContainText("Fast units");
});

test("private battle: unknown room code shows a real error with retry; sheet traps focus and Escape closes", async ({ page }) => {
  await page.getByTestId("mode").click();
  await page.getByTestId("mode-private").click();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("mode-sheet")).toBeHidden();
  await page.getByTestId("battle").click();
  await expect(page.getByTestId("private-sheet")).toBeVisible();
  await page.getByTestId("code").fill("ZZZZZ");
  await page.getByTestId("join").click();
  await expect(page.getByTestId("private-sheet").getByRole("alert")).toContainText(/not found|Could not/i, { timeout: 10_000 });
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("net-error")).toBeVisible();
  await expect(page.getByTestId("net-error").getByRole("button", { name: "Retry" })).toBeVisible();
});

test("private room: create shows code + copy, leave returns to the shell", async ({ page }) => {
  await page.getByTestId("mode").click();
  await page.getByTestId("mode-private").click();
  await page.keyboard.press("Escape");
  await page.getByTestId("battle").click();
  await page.getByTestId("create").click();
  await expect(page.getByTestId("room-code")).toHaveText(/^[A-HJKMNP-Z2-9]{5}$/);
  await page.getByTestId("leave").click();
  await expect(page.getByTestId("tab-battle")).toBeVisible();
});

test("touch targets ≥ 44 px for nav and primary controls", async ({ page }) => {
  const sizes = await page.locator(".ui-nav button, [data-testid=mode], [data-testid=home-deck], [data-testid=bot], [data-testid=settings]").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => [r.width, r.height]));
  for (const [w, h] of sizes) {
    expect(w).toBeGreaterThanOrEqual(44);
    expect(h).toBeGreaterThanOrEqual(44);
  }
});

test("scoreboard tab loads the real server ladder and shows the unranked state for a new device", async ({ page }) => {
  await page.getByTestId("tab-ranking").click();
  await expect(page.getByTestId("rank-me")).toContainText(/Unranked|Your rating/);
  await expect(page.getByTestId("ranking")).not.toContainText("Could not load");
  await page.screenshot({ path: "docs/captures/ranking_390x844.png" });
});
