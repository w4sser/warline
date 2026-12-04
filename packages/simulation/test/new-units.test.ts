/** Owner request 2026-12-04: Strb 90 (river), RBS 70, Hkp 4 transport, Ksp 58 team. */
import { describe, expect, it } from "vitest";
import { ARENA, MG_TEAM, STARTER_DECKS, checkPlacement } from "@warline/content";
import { createMatch, setReady, spawnForScenario, step, submitCommand, type Match } from "../src/index.ts";

function started(noTowers = true): Match {
  const m = createMatch({ matchId: "nu", seed: 9, decks: [[...STARTER_DECKS.combinedArms], [...STARTER_DECKS.counterTempo]] });
  if (noTowers) for (const s of m.structures) s.weapon = null;
  setReady(m, 0);
  setReady(m, 1);
  while (m.phase !== "regulation") step(m);
  return m;
}
const run = (m: Match, s: number) => {
  for (let i = 0; i < s * 20; i++) step(m);
};

describe("placement rules", () => {
  it("Strb 90 deploys only in the river, clear of bridges", () => {
    expect(checkPlacement(0, "strb90", 0, 0).ok).toBe(true);
    expect(checkPlacement(1, "strb90", -2, 0.3).ok).toBe(true);
    expect(checkPlacement(0, "strb90", 0, -3).ok).toBe(false);
    expect(checkPlacement(0, "strb90", ARENA.laneX[0], 0).ok).toBe(false);
  });
  it("Hkp 4 drop point: any dry ground, not river or structures", () => {
    expect(checkPlacement(0, "hkp4", 3, 8).ok).toBe(true); // enemy half
    expect(checkPlacement(0, "hkp4", 3, 0).ok).toBe(false);
    expect(checkPlacement(0, "hkp4", 0, ARENA.hq.z).ok).toBe(false);
  });
});

describe("Strb 90", () => {
  it("patrols inside the channel and shoots infantry on the bank", () => {
    const m = started();
    const b = spawnForScenario(m, 0, "strb90", 2, 0);
    const xs: number[] = [];
    for (let i = 0; i < 200; i++) {
      step(m);
      xs.push(b.x);
      expect(Math.abs(b.z)).toBeLessThan(ARENA.riverHalfDepth);
    }
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(3);
    const r = spawnForScenario(m, 1, "rifle", b.x, 2.4);
    run(m, 15);
    expect(r.hp).toBeLessThan(360);
  });
});

describe("Strb 90 amphibious landing + RBS 17", () => {
  it("lands one rifle section on the enemy bank once, shortly after deploy", () => {
    const m = started();
    const b = spawnForScenario(m, 0, "strb90", 2, 0);
    const rifles = () => [...m.entities.values()].filter((e) => e.cardId === "rifle" && e.owner === 0);
    run(m, 0.5);
    expect(rifles().length).toBe(0);
    run(m, 1.5);
    expect(rifles().length).toBe(1);
    const r = rifles()[0]!;
    expect(Math.sign(r.z)).toBe(1); // slot 0 attacks toward +z
    expect(Math.abs(r.z)).toBeGreaterThan(ARENA.riverHalfDepth);
    run(m, 5);
    expect(rifles().length).toBe(1);
    void b;
  });
  it("hits a vehicle beyond gun range with the missile", () => {
    const m = started();
    const b = spawnForScenario(m, 0, "strb90", 0, 0);
    const jeep = spawnForScenario(m, 1, "jeep", 0, 5.8);
    jeep.speed = 0;
    jeep.weapon = null;
    run(m, 1);
    expect(jeep.hp).toBeLessThan(jeep.maxHp);
    void b;
  });
});

describe("RBS 70", () => {
  it("brings down a Hind and ignores ground units", () => {
    const m = started();
    const team = spawnForScenario(m, 0, "rbs70", -5.5, -6);
    const hind = spawnForScenario(m, 1, "hind", -5.5, -1);
    const tank = spawnForScenario(m, 1, "strv121", 2, -4);
    run(m, 10);
    expect(hind.hp).toBeLessThanOrEqual(0);
    expect(tank.hp).toBe(tank.maxHp);
    void team;
  });
});

describe("Hkp 4", () => {
  it("flies from its baseline to the drop point, unloads two rifle sections and leaves", () => {
    const m = started();
    m.players[0].hand = ["hkp4", "rifle", "antiarmor", "gepard"];
    m.players[0].supply = 10;
    submitCommand(m, 0, { type: "deploy", commandId: "h1", cardId: "hkp4", x: 3, z: 8 });
    step(m);
    const heli = [...m.entities.values()].find((e) => e.cardId === "hkp4")!;
    expect(heli.z).toBeLessThan(-ARENA.halfLength + 1);
    run(m, 15);
    const rifles = [...m.entities.values()].filter((e) => e.cardId === "rifle" && e.owner === 0);
    expect(rifles.length).toBe(2);
    expect(rifles.every((r) => r.z > 5)).toBe(true);
    run(m, 15);
    expect(m.entities.has(heli.id)).toBe(false);
  });

  it("can be shot down by a Gepard before it unloads", () => {
    const m = started();
    spawnForScenario(m, 1, "gepard", 3, 2.6);
    m.players[0].hand = ["hkp4", "rifle", "antiarmor", "gepard"];
    m.players[0].supply = 10;
    submitCommand(m, 0, { type: "deploy", commandId: "h2", cardId: "hkp4", x: 3, z: 8 });
    run(m, 20);
    expect([...m.entities.values()].filter((e) => e.cardId === "rifle" && e.owner === 0).length).toBe(0);
  });
});

describe("Ksp 58 team", () => {
  it("digs in when it stops in contact: stronger weapon, cannot move", () => {
    const m = started();
    const mg = spawnForScenario(m, 0, "mg58", -5.5, -4);
    const target = spawnForScenario(m, 1, "bunker", -5.5, -1.0); // static, unarmed for the test
    target.weapon = null;
    run(m, 6);
    expect(mg.state).toBe("deployed");
    expect(mg.weapon).toBe(MG_TEAM.deployed);
    const x = mg.x;
    const z = mg.z;
    run(m, 1);
    expect(mg.x).toBe(x);
    expect(mg.z).toBe(z);
  });
});
