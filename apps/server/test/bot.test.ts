import { describe, expect, it } from "vitest";
import { ARENA, MATCH_RULES, STARTER_DECKS } from "@warline/content";
import { createMatch, privateView, publicView, setReady, spawnForScenario, step, submitCommand } from "@warline/simulation";
import { BotCommander } from "../src/bot.ts";

function started() {
  const m = createMatch({ matchId: "b", seed: 3, decks: [[...STARTER_DECKS.combinedArms], [...STARTER_DECKS.counterTempo]] });
  setReady(m, 0);
  setReady(m, 1);
  while (m.phase !== "regulation") step(m);
  return m;
}

describe("bot commander (legal information only)", () => {
  it("answers an armored threat in its lane with Anti-armor when it holds it", () => {
    const m = started();
    m.players[1].hand = ["antiarmor", "rifle", "bunker", "jeep"];
    m.players[1].supply = 6;
    spawnForScenario(m, 0, "strv121", -5.5, 1.5); // crossing into the bot's half, lane 0
    const bot = new BotCommander(1, 1, 0);
    const cmd = bot.decide(publicView(m), privateView(m, 1))!;
    expect(cmd.cardId).toBe("antiarmor");
    expect(cmd.x).toBeLessThan(0); // same lane
    expect(cmd.z).toBeGreaterThan(ARENA.deploy.minAbsZ - 1e-9); // own half
  });

  it("answers deep threats (at the Outpost / HQ) instead of skipping them", () => {
    for (const depth of [4.8, 7, 9, 11]) {
      const m = started();
      m.players[1].hand = ["antiarmor", "rifle", "bunker", "jeep"];
      m.players[1].supply = 6;
      spawnForScenario(m, 0, "strv121", -5.5, depth);
      const cmd = new BotCommander(1, 1, 0).decide(publicView(m), privateView(m, 1));
      expect(cmd?.cardId, `depth ${depth}`).toBe("antiarmor");
    }
  });

  it("answers the most valuable class in a push, not the screen in front", () => {
    const m = started();
    m.players[1].hand = ["antiarmor", "jeep", "bunker", "rifle"];
    m.players[1].supply = 6;
    spawnForScenario(m, 0, "strv121", -5.5, 1.0);
    spawnForScenario(m, 0, "rifle", -5.5, 2.4);
    expect(new BotCommander(1, 1, 0).decide(publicView(m), privateView(m, 1))?.cardId).toBe("antiarmor");
  });

  it("intercepts an announced enemy strike with Draken at the public target marker", () => {
    const m = started();
    m.players[1].hand = ["draken", "rifle", "bunker", "jeep"];
    m.players[1].supply = 6;
    m.players[0].hand = ["viggen", "rifle", "strv121", "gepard"];
    m.players[0].supply = 10;
    submitCommand(m, 0, { type: "deploy", commandId: "v", cardId: "viggen", x: 2, z: 6 });
    step(m);
    const cmd = new BotCommander(1, 1, 0).decide(publicView(m), privateView(m, 1))!;
    expect(cmd.cardId).toBe("draken");
    expect(cmd.x).toBeCloseTo(2, 6);
    expect(cmd.z).toBeCloseTo(6, 6);
  });

  it("answers persistent air with Gepard and never uses ground-only cards against it", () => {
    const m = started();
    m.players[1].hand = ["gepard", "strv121", "antiarmor", "rifle"];
    m.players[1].supply = 8;
    spawnForScenario(m, 0, "hind", 5.5, 2);
    const cmd = new BotCommander(1, 1, 0).decide(publicView(m), privateView(m, 1))!;
    expect(cmd.cardId).toBe("gepard");
  });

  it("only produces commands that the authoritative simulation accepts", () => {
    const m = started();
    const bots = [new BotCommander(0, 5, 10), new BotCommander(1, 6, 10)];
    let accepted = 0;
    let rejected = 0;
    for (let t = 0; t < 20 * 120 && m.phase !== "ended"; t++) {
      for (const b of bots) {
        const c = b.decide(publicView(m), privateView(m, b.slot));
        if (c) submitCommand(m, b.slot, { type: "deploy", ...c });
      }
      step(m);
      for (const a of m.acks) a.status === "accepted" ? accepted++ : rejected++;
    }
    expect(accepted).toBeGreaterThan(20);
    expect(rejected).toBe(0);
  });

  it("end-to-end mirror: identical decks and bot seeds on both seats give a mirrored match", () => {
    const m = createMatch({ matchId: "mir", seed: 11, decks: [[...STARTER_DECKS.combinedArms], [...STARTER_DECKS.combinedArms]] });
    // Identical hands/queues so both bots see mirrored worlds.
    m.players[1].hand = m.players[0].hand.slice();
    m.players[1].queue = m.players[0].queue.slice();
    setReady(m, 0);
    setReady(m, 1);
    const bots = [new BotCommander(0, 42, 20), new BotCommander(1, 42, 20)];
    const mir = (id: string) => id.replace(/^s(\d)/, (_, d) => `s${1 - +d}`).replace(/op(\d)/, (_, l) => `op${1 - +l}`);
    for (let t = 0; t < 20 * 240 && m.phase !== "ended"; t++) {
      for (const b of bots) {
        const c = b.decide(publicView(m), privateView(m, b.slot));
        if (c) submitCommand(m, b.slot, { type: "deploy", ...c });
      }
      step(m);
      for (const s of m.structures) expect(m.structures.find((o) => o.id === mir(s.id))!.hp, `tick ${m.tick} ${s.id}`).toBe(s.hp);
    }
    expect(m.result?.winner ?? null).toBeNull();
  });
});

describe("bot strikes (owner 2026-12-05: Viggen bombed empty ground)", () => {
  it("with supply capped and no enemy units, Viggen goes at an enemy outpost or waits — never empty ground", () => {
    const m = started();
    m.players[1].hand = ["viggen", "draken", "barrage", "gepard"];
    m.players[1].supply = MATCH_RULES.supplyCap;
    const cmd = new BotCommander(1, 1, 0).decide(publicView(m), privateView(m, 1));
    expect(cmd, "capped bot still acts").toBeTruthy();
    if (cmd && (cmd.cardId === "viggen" || cmd.cardId === "barrage")) {
      const nearOutpost = ARENA.laneX.some((lx) => Math.hypot(cmd.x - lx, cmd.z - -ARENA.outpost.z) < 1.5);
      expect(nearOutpost, `${cmd.cardId} at ${cmd.x},${cmd.z}`).toBe(true);
    }
  });
  it("strike target: the enemy group when there is one, else the weakest standing enemy outpost", () => {
    const m = started();
    const bot = new BotCommander(1, 1, 0) as unknown as { strikeTarget(p: ReturnType<typeof publicView>): { x: number; z: number } | null };
    expect(bot.strikeTarget(publicView(m))).toMatchObject({ z: -ARENA.outpost.z });
    spawnForScenario(m, 0, "rifle", 4, -6);
    expect(bot.strikeTarget(publicView(m))).toMatchObject({ x: 4, z: -6 });
  });

});
