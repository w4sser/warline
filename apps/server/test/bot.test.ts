import { describe, expect, it } from "vitest";
import { ARENA, STARTER_DECKS } from "@warline/content";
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
});
