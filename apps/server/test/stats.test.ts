import { describe, expect, it } from "vitest";
import { STARTER_DECKS } from "@warline/content";
import { createMatch, privateView, publicView, setReady, step, submitCommand } from "@warline/simulation";
import { BotCommander } from "../src/bot.ts";
import { aggregate, recordMatch, recentMatches } from "../src/stats.ts";

describe("match statistics", () => {
  it("records an anonymous per-card summary of a finished bot-vs-bot match", () => {
    const m = createMatch({ matchId: "st", seed: 11, decks: [[...STARTER_DECKS.combinedArms], [...STARTER_DECKS.counterTempo]] });
    setReady(m, 0);
    setReady(m, 1);
    const bots = [new BotCommander(0, 3, 10), new BotCommander(1, 4, 10)];
    let n = 0;
    while (!m.result && m.tick < 20 * 400) {
      for (const b of bots) {
        const c = b.decide(publicView(m), privateView(m, b.slot));
        if (c) submitCommand(m, b.slot, { type: "deploy", ...c, commandId: `c${n++}` });
      }
      step(m);
    }
    expect(m.result).not.toBeNull();
    const s = recordMatch(m, "bot", "normal", [{ id: "dev-abc12345", name: "Robert", bot: false }, { name: "Training Bot", bot: true }])!;
    expect(s.players[0]!.playerId).toBe("dev-abc12345");
    expect(s.tempo).toBe("standard");
    expect(Array.isArray(s.players[0]!.deployTimesS)).toBe(true);
    expect(s.players[0]!.deployTimesS!.length).toBe(Object.values(s.players[0]!.deployed).reduce((a, b) => a + b, 0));
    expect(s.players[0]!.name).toBe("Robert");
    expect(s.players[1]!.bot).toBe(true);
    expect(s.players[1]!.playerId).toBeUndefined();
    expect(s.players[0]!.deck.length).toBe(8);
    const deployedTotal = Object.values(s.players[0]!.deployed).reduce((a, b) => a + b, 0) + Object.values(s.players[1]!.deployed).reduce((a, b) => a + b, 0);
    expect(deployedTotal).toBeGreaterThan(5);
    const dmg = [...Object.values(s.players[0]!.unitDamage), ...Object.values(s.players[1]!.unitDamage)].reduce((a, b) => a + b, 0);
    expect(dmg).toBeGreaterThan(0);
    expect(JSON.stringify(s)).not.toMatch(/session|room/i);
    const agg = aggregate({ mode: "bot" });
    expect(agg.matches).toBeGreaterThanOrEqual(1);
    expect(agg.cards.length).toBeGreaterThan(0);
    expect(recentMatches(1)[0]).toBe(s);
  });
});
