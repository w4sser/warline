import { describe, expect, it } from "vitest";
import { CARD_BALANCE, MATCH_RULES, STARTER_DECKS, type TempoPreset } from "@warline/content";
import { createMatch, regenInterval, setReady, spawnForScenario, step, submitCommand } from "../src/index.ts";

function started(tempo?: TempoPreset) {
  const m = createMatch({ matchId: "t", seed: 4, decks: [[...STARTER_DECKS.combinedArms], [...STARTER_DECKS.counterTempo]], ...(tempo ? { tempo } : {}) });
  setReady(m, 0);
  setReady(m, 1);
  while (m.phase !== "regulation") step(m);
  return m;
}

describe("tempo presets (owner 2026-12-05 tempo test)", () => {
  it("standard keeps today's numbers", () => {
    const m = started();
    expect(regenInterval(m)).toBe(MATCH_RULES.regenIntervalTicks);
    expect(spawnForScenario(m, 0, "strv121", -5.5, -6).speed).toBe(CARD_BALANCE.strv121!.speed);
  });
  it("fast_supply: 1 Supply per 1.8 s", () => {
    expect(regenInterval(started("fast_supply"))).toBe(36);
  });
  it("fast_units: units 25 % faster, economy unchanged", () => {
    const m = started("fast_units");
    expect(regenInterval(m)).toBe(MATCH_RULES.regenIntervalTicks);
    expect(spawnForScenario(m, 0, "strv121", -5.5, -6).speed).toBeCloseTo(CARD_BALANCE.strv121!.speed * 1.25, 3);
  });
  it("records deploy ticks, first contact and the regulation start; tempo goes into the replay header", () => {
    const m = started("fast_units");
    expect(m.replay.header.tempo).toBe("fast_units");
    const start = m.stats.regulationStartTick;
    expect(start).toBeGreaterThan(0);
    submitCommand(m, 0, { type: "deploy", commandId: "a", cardId: m.players[0].hand[0]!, x: -5.5, z: -6 } as never);
    for (let i = 0; i < 20 * 40 && m.stats.firstHitTick === null; i++) {
      if (i === 40) submitCommand(m, 1, { type: "deploy", commandId: "b", cardId: m.players[1].hand[0]!, x: -5.5, z: 6 } as never);
      step(m);
    }
    expect(m.stats.deployTicks[0].length + m.stats.deployTicks[1].length).toBeGreaterThan(0);
    expect(m.stats.firstHitTick).not.toBeNull();
  });
});
