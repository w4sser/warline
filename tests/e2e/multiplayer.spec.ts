/**
 * Browser E2E: two INDEPENDENT browser contexts join the same live server room through the UI,
 * ready up, and one deployment made with a real pointer drag appears on both clients.
 */
import { test, expect, type Page } from "@playwright/test";

/** Screen position of a canonical arena point, from the client's own camera transform. */
async function arenaPoint(page: Page, x: number, z: number) {
  return page.evaluate(([x, z]) => (window as unknown as { __warline: { view: { worldToScreen(x: number, z: number): { x: number; y: number } } } }).__warline.view.worldToScreen(x!, z!), [x, z]);
}

async function entityCount(page: Page) {
  return page.evaluate(() => {
    const w = (window as unknown as { __warline?: { session: { state: { entities: Map<string, unknown> } } } }).__warline;
    return w?.session.state?.entities?.size ?? -1;
  });
}

test("two browser clients: create/join, ready, drag-deploy, visible on both, reconnect after reload", async ({ browser }) => {
  test.setTimeout(150_000); // two software-rendered WebGL pages (skinned squads) in one headless browser
  const ctxA = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const ctxB = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const a = await ctxA.newPage();
  const b = await ctxB.newPage();

  await a.goto("/");
  await a.getByTestId("mode").click();
  await a.getByTestId("mode-private").click();
  await a.keyboard.press("Escape");
  await a.getByTestId("battle").click();
  await a.getByTestId("create").click();
  const code = (await a.getByTestId("room-code").textContent())!.trim();
  expect(code.length).toBeGreaterThan(3);

  await b.goto(`/?join=${code}`);
  await b.getByTestId("join").click();
  await expect(b.getByTestId("lobby")).toBeVisible();

  await a.getByTestId("ready").click();
  await b.getByTestId("ready").click();
  await expect(a.getByTestId("arena")).toBeVisible();
  await expect(b.getByTestId("arena")).toBeVisible();
  // Countdown -> regulation (test server: 20 s regulation).
  await expect.poll(() => a.evaluate(() => (window as unknown as { __warline: { session: { state: { phase: string } } } }).__warline.session.state.phase), { timeout: 10_000 }).toBe("regulation");

  // Drag the first affordable card from A's hand onto A's own half (lower part of the arena).
  const PERSISTENT = '.card:not(.poor):not([data-card="coverfire"]):not([data-card="viggen"]):not([data-card="draken"]):not([data-card="mines"]):not([data-card="barrage"]):not([data-card="strb90"]):not([data-card="hkp4"])';
  const cards = a.getByTestId("hand").locator(PERSISTENT);
  await expect(cards.first()).toBeVisible();
  const cardId = await cards.first().getAttribute("data-card");
  const src = (await cards.first().boundingBox())!;
  // Slot 0 owns z < 0. Viggen targets the enemy half.
  const target = cardId === "viggen" ? await arenaPoint(a, 4, 7) : await arenaPoint(a, 4, -5);
  await a.mouse.move(src.x + src.width / 2, src.y + src.height / 2);
  await a.mouse.down();
  await a.mouse.move(target.x, target.y - 40, { steps: 6 });
  await a.mouse.move(target.x, target.y, { steps: 4 });
  await a.screenshot({ path: "docs/captures/e2e_drag_preview_A.png" });
  await a.mouse.up();

  await expect.poll(() => entityCount(a), { timeout: 5000 }).toBe(1);
  await expect.poll(() => entityCount(b), { timeout: 5000 }).toBe(1);
  // Slot 1 deploys through its own rotated camera (canonical z > 0 is B's own half).
  // Persistent ground units only (effects expire within 3 s, sorties target the enemy half).
  const bCards = b.getByTestId("hand").locator(PERSISTENT);
  const bCard = await bCards.first().getAttribute("data-card");
  const bSrc = (await bCards.first().boundingBox())!;
  const bTarget = bCard === "viggen" ? await arenaPoint(b, -4, -7) : await arenaPoint(b, -4, 5);
  expect(bTarget.y).toBeGreaterThan(422); // B's own half is on the lower half of B's screen
  await b.mouse.move(bSrc.x + bSrc.width / 2, bSrc.y + bSrc.height / 2);
  await b.mouse.down();
  await b.mouse.move(bTarget.x, bTarget.y - 40, { steps: 6 });
  await b.mouse.move(bTarget.x, bTarget.y, { steps: 4 });
  await b.mouse.up();
  await expect.poll(() => entityCount(a), { timeout: 5000 }).toBe(2);
  await expect.poll(() => entityCount(b), { timeout: 5000 }).toBe(2);
  const owners = await a.evaluate(() => [...(window as unknown as { __warline: { session: { state: { entities: Map<string, { owner: number; z: number }> } } } }).__warline.session.state.entities.values()].map((e) => ({ owner: e.owner, z: e.z })));
  // B's freshly deployed unit is on B's own half in canonical coordinates (A's unit may already be advancing).
  const bUnit = owners.find((e) => e.owner === 1);
  expect(bUnit, "B's unit present").toBeTruthy();
  if (bCard !== "viggen") expect(bUnit!.z).toBeGreaterThan(0);
  await a.waitForTimeout(800);
  await a.screenshot({ path: "docs/captures/e2e_client_A_slot0.png" });
  await b.screenshot({ path: "docs/captures/e2e_client_B_slot1.png" });

  // B never holds A's private hand.
  const bHand = await b.evaluate(() => (window as unknown as { __warline: { session: { priv: { slot: number } } } }).__warline.session.priv.slot);
  expect(bHand).toBe(1);

  // A reloads the page mid-match: seat restored from the reconnection token, match continued.
  const tickBefore = await b.evaluate(() => (window as unknown as { __warline: { session: { state: { tick: number } } } }).__warline.session.state.tick);
  await a.reload();
  await expect(a.getByTestId("arena")).toBeVisible({ timeout: 10_000 });
  // After reload A sees exactly what B sees (units may have fought meanwhile; duels are short now).
  await expect.poll(async () => (await entityCount(a)) === (await entityCount(b)) && (await entityCount(a)) > 0, { timeout: 5000 }).toBe(true);
  const tickAfter = await a.evaluate(() => (window as unknown as { __warline: { session: { state: { tick: number }; hello: { slot: number } } } }).__warline.session.state.tick);
  // The short test match may legitimately have ended meanwhile (towers fall faster since bal-0.7).
  const phaseAfter = await a.evaluate(() => (window as unknown as { __warline: { session: { state: { phase: string } } } }).__warline.session.state.phase);
  if (phaseAfter !== "ended") expect(tickAfter).toBeGreaterThan(tickBefore);
  else expect(tickAfter).toBeGreaterThanOrEqual(tickBefore);
  const slotAfter = await a.evaluate(() => (window as unknown as { __warline: { session: { hello: { slot: number } } } }).__warline.session.hello.slot);
  expect(slotAfter).toBe(0);

  await ctxA.close();
  await ctxB.close();
});

test("bot match through the UI is clearly labelled and the bot deploys", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("bot").click();
  await expect(page.getByTestId("lobby")).toContainText("BOT");
  await page.getByTestId("ready").click();
  await expect(page.getByTestId("arena")).toBeVisible();
  await expect.poll(() => entityCount(page), { timeout: 25_000 }).toBeGreaterThan(0);
  // Let combat happen, capture mid-fight.
  await page.waitForTimeout(9000);
  await page.screenshot({ path: "docs/captures/e2e_bot_match.png" });
  // Short test regulation (20 s) + overtime: a server-verified result appears, then rematch.
  await expect(page.getByTestId("result")).toBeVisible({ timeout: 30_000 });
  await page.screenshot({ path: "docs/captures/e2e_bot_result.png" });
  await page.getByTestId("rematch").click();
  await expect(page.getByTestId("result")).toBeHidden({ timeout: 10_000 });
  await expect(page.getByTestId("timer")).toBeVisible();
  const matchNumber = await page.evaluate(() => (window as unknown as { __warline: { session: { state: { matchNumber: number } } } }).__warline.session.state.matchNumber);
  expect(matchNumber).toBe(2);
});
