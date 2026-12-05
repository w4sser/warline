/** Owner request 2026-12-04 (Lord's design input): Tiger II super-heavy — must be answered, can be answered. */
import { describe, expect, it } from "vitest";
import { ARENA, CARD_BALANCE, STARTER_DECKS } from "@warline/content";
import { createMatch, setReady, spawnForScenario, step, type Match } from "../src/index.ts";

function started(): Match {
  const m = createMatch({ matchId: "sup", seed: 5, decks: [[...STARTER_DECKS.combinedArms], [...STARTER_DECKS.counterTempo]] });
  setReady(m, 0);
  setReady(m, 1);
  while (m.phase !== "regulation") step(m);
  return m;
}
const run = (m: Match, seconds: number) => {
  for (let i = 0; i < seconds * 20; i++) step(m);
};

describe("Tiger II super-heavy", () => {
  it("is costly, slow and much tougher than a Strv 121", () => {
    expect(CARD_BALANCE.tiger2!.supply).toBeGreaterThanOrEqual(8);
    expect(CARD_BALANCE.tiger2!.speed).toBeLessThan(CARD_BALANCE.strv121!.speed * 0.7);
    expect(CARD_BALANCE.tiger2!.hp).toBeGreaterThan(CARD_BALANCE.strv121!.hp * 1.6); // bal-0.11.0 telemetry nerf (was 2x)
  });

  it("unanswered, it destroys an enemy outpost", () => {
    const m = started();
    spawnForScenario(m, 0, "tiger2", -5.5, -3);
    run(m, 80);
    const op = m.structures.find((s) => s.owner === 1 && s.kind === "outpost" && s.x < 0)!;
    expect(op.hp).toBe(0);
  });

  it("beats a Strv 121 head-on", () => {
    const m = started();
    for (const s of m.structures) s.weapon = null;
    const t = spawnForScenario(m, 0, "tiger2", -5.5, -4);
    const s = spawnForScenario(m, 1, "strv121", -5.5, 4);
    run(m, 40);
    expect(s.hp).toBeLessThanOrEqual(0);
    expect(t.hp).toBeGreaterThan(0);
  });

  it("two anti-armor teams (6 Supply) stop it before it reaches the outpost", () => {
    const m = started();
    const t = spawnForScenario(m, 0, "tiger2", -5.5, -3);
    spawnForScenario(m, 1, "antiarmor", -6.2, ARENA.outpost.z - 3);
    spawnForScenario(m, 1, "antiarmor", -4.8, ARENA.outpost.z - 3);
    run(m, 80);
    const op = m.structures.find((s) => s.owner === 1 && s.kind === "outpost" && s.x < 0)!;
    expect(t.hp).toBeLessThanOrEqual(0);
    expect(op.hp).toBeGreaterThan(0);
  });
});
