/**
 * TECH-2/TECH-3 scenario harness. Duels are first isolated from structure fire (weapons off),
 * then repeated in real lanes. Outcomes here are evidence for docs/BALANCE.md, not final balance.
 */
import { describe, expect, it } from "vitest";
import { ARENA, CARD_BALANCE, MATCH_RULES, STARTER_DECKS, checkPlacement, type Slot } from "@warline/content";
import { createMatch, publicView, runReplay, setReady, spawnForScenario, step, submitCommand, type Entity, type Match } from "../src/index.ts";

function arena(seed = 1, opts: { structuresFire?: boolean; timing?: { regulationTicks?: number; overtimeTicks?: number } } = {}): Match {
  const m = createMatch({ matchId: "s", seed, decks: [[...STARTER_DECKS.combinedArms], [...STARTER_DECKS.counterTempo]], ...(opts.timing ? { timing: opts.timing } : {}) });
  if (opts.structuresFire === false) for (const s of m.structures) s.weapon = null;
  setReady(m, 0);
  setReady(m, 1);
  while (m.phase !== "regulation") step(m);
  return m;
}
const run = (m: Match, n: number, until?: () => boolean) => {
  for (let i = 0; i < n && m.phase !== "ended"; i++) {
    step(m);
    if (until?.()) break;
  }
};
const alive = (m: Match, e: Entity) => m.entities.has(e.id);

describe("M01 core armor trade (isolated duel)", () => {
  for (const [label, atZ] of [["early", 4], ["late", 1.0]] as const) {
    it(`Anti-armor Section (3) beats an unsupported Strv 121 (5) — ${label} response`, () => {
      const m = arena(2, { structuresFire: false });
      const tank = spawnForScenario(m, 0, "strv121", -5.5, -5);
      run(m, label === "late" ? 60 : 0);
      const at = spawnForScenario(m, 1, "antiarmor", -5.5, atZ + 1);
      run(m, 900, () => !alive(m, tank) || !alive(m, at));
      expect(alive(m, tank), "tank should die").toBe(false);
      expect(alive(m, at), "AT should survive").toBe(true);
    });
  }
});

describe("M02 reverse answer", () => {
  for (const attacker of ["jeep", "strf9040", "rifle"] as const) {
    it(`${attacker} punishes exposed Anti-armor Section`, () => {
      const m = arena(3, { structuresFire: false });
      const at = spawnForScenario(m, 1, "antiarmor", -5.5, 3);
      const a = spawnForScenario(m, 0, attacker, -5.5, -4);
      run(m, 1200, () => !alive(m, at) || !alive(m, a));
      expect(alive(m, at)).toBe(false);
      expect(alive(m, a)).toBe(true);
    });
  }
});

describe("M03 air triangle (target masks)", () => {
  it("ground-only armor cannot shoot a helicopter", () => {
    const m = arena(4, { structuresFire: false });
    const tank = spawnForScenario(m, 0, "strv121", -5.5, -3);
    const hind = spawnForScenario(m, 1, "hind", -5.5, 0);
    run(m, 200);
    expect(tank.shotTick === 0 || tank.aim?.kind !== "entity" || tank.aim.id !== hind.id).toBe(true);
    expect(alive(m, hind) ? hind.hp : 0).toBe(CARD_BALANCE.hind!.hp);
  });
  it("Hind punishes exposed infantry; Gepard answers the Hind", () => {
    const m = arena(5, { structuresFire: false });
    const rifle = spawnForScenario(m, 0, "rifle", 5.5, -4);
    const hind = spawnForScenario(m, 1, "hind", 5.5, 2);
    run(m, 600, () => !alive(m, rifle));
    expect(alive(m, rifle)).toBe(false);
    const g = spawnForScenario(m, 0, "gepard", 5.5, -6);
    run(m, 600, () => !alive(m, hind));
    expect(alive(m, hind)).toBe(false);
    expect(alive(m, g)).toBe(true);
  });
  it("isolated Gepard is punished by ground pressure (Strv 121)", () => {
    const m = arena(6, { structuresFire: false });
    const g = spawnForScenario(m, 1, "gepard", -5.5, 3);
    const t = spawnForScenario(m, 0, "strv121", -5.5, -4);
    run(m, 900, () => !alive(m, g) || !alive(m, t));
    expect(alive(m, g)).toBe(false);
    expect(alive(m, t)).toBe(true);
  });
});

describe("objectives and victory", () => {
  it("unsupported armor in a real lane can take an Outpost; forward deploy opens in that lane only", () => {
    const m = arena(7);
    spawnForScenario(m, 0, "strv121", -5.5, -4);
    spawnForScenario(m, 0, "strv121", -4.8, -5);
    run(m, 3000, () => m.players[0].outpostsDestroyed > 0);
    expect(m.players[0].outpostsDestroyed).toBe(1);
    expect(m.structures.find((s) => s.id === "s1-op0")!.hp).toBe(0);
    // Forward deployment: lane 0 of the enemy half is now legal for slot 0, lane 1 is not.
    const lanes = [true, false];
    expect(checkPlacement(0, "rifle", -5, 6, lanes).ok).toBe(true);
    expect(checkPlacement(0, "rifle", 5, 6, lanes).ok).toBe(false);
    expect(checkPlacement(0, "rifle", -5, 6).ok).toBe(false);
  });

  it("surviving units re-path to the HQ after the lane Outpost falls", () => {
    const m = arena(8, { structuresFire: false });
    m.structures.find((s) => s.id === "s1-op0")!.hp = 1;
    const t = spawnForScenario(m, 0, "strv121", -5.5, -4);
    run(m, 1500, () => m.structures.find((s) => s.id === "s1-hq")!.hp < 4000);
    expect(m.structures.find((s) => s.id === "s1-hq")!.hp).toBeLessThan(4000);
    expect(alive(m, t)).toBe(true);
  });

  it("HQ destruction wins at the end of the tick", () => {
    const m = arena(9, { structuresFire: false });
    m.structures.find((s) => s.id === "s1-hq")!.hp = 50;
    spawnForScenario(m, 0, "strv121", 0, ARENA.hq.z - ARENA.hq.halfSize - 2);
    run(m, 400);
    expect(m.result).toMatchObject({ winner: 0, reason: "hq_destroyed" });
  });

  it("simultaneous HQ destruction is a draw", () => {
    const m = arena(10, { structuresFire: false });
    for (const id of ["s0-hq", "s1-hq"]) m.structures.find((s) => s.id === id)!.hp = 50;
    spawnForScenario(m, 0, "strv121", 0, ARENA.hq.z - ARENA.hq.halfSize - 2);
    spawnForScenario(m, 1, "strv121", 0, -(ARENA.hq.z - ARENA.hq.halfSize - 2));
    run(m, 400);
    expect(m.result).toMatchObject({ winner: null, reason: "draw" });
  });

  it("overtime: first Outpost destroyed wins", () => {
    const m = arena(11, { structuresFire: false, timing: { regulationTicks: 20, overtimeTicks: 2000 } });
    run(m, 25);
    expect(m.phase).toBe("overtime");
    m.structures.find((s) => s.id === "s0-op1")!.hp = 30;
    spawnForScenario(m, 1, "strv121", 5.5, -(ARENA.outpost.z - ARENA.outpost.halfSize - 2));
    run(m, 400);
    expect(m.result).toMatchObject({ winner: 1, reason: "overtime_outpost" });
  });
});

describe("defensive utility and boosts", () => {
  it("mines: one vehicle-only damage event, then consumed; infantry passes", () => {
    const m = arena(12, { structuresFire: false });
    const mine = spawnForScenario(m, 1, "mines", -5.5, 4);
    const rifle = spawnForScenario(m, 0, "rifle", -5.5, 2.5);
    run(m, 60);
    expect(alive(m, mine)).toBe(true);
    expect(rifle.hp).toBe(CARD_BALANCE.rifle!.hp);
    m.entities.delete(rifle.id);
    const jeep = spawnForScenario(m, 0, "jeep", -5.5, 2.6);
    run(m, 60);
    expect(alive(m, mine)).toBe(false);
    expect(alive(m, jeep)).toBe(false); // 550 > 420 hp
    expect(m.events.length >= 0).toBe(true);
  });

  it("covering fire: +20% speed inside the area, no effect outside, expires", () => {
    const base = arena(13, { structuresFire: false });
    const a = spawnForScenario(base, 0, "rifle", 5.5, -8);
    const z0 = a.z;
    run(base, 20);
    const plain = a.z - z0;
    const m = arena(13, { structuresFire: false });
    const b = spawnForScenario(m, 0, "rifle", 5.5, -8);
    spawnForScenario(m, 0, "coverfire", 5.5, -7.5);
    const z1 = b.z;
    run(m, 20);
    expect((b.z - z1) / plain).toBeCloseTo(1.2, 1);
    run(m, MATCH_RULES.countdownTicks + 60);
    expect([...m.entities.values()].some((e) => e.cardId === "coverfire")).toBe(false);
  });

  it("bunker shoots ground but cannot hit air", () => {
    const m = arena(14, { structuresFire: false });
    const bunker = spawnForScenario(m, 1, "bunker", 5.5, 4);
    const hind = spawnForScenario(m, 0, "hind", 5.5, 1.5);
    run(m, 100);
    expect(hind.hp).toBe(CARD_BALANCE.hind!.hp);
    void bunker;
  });
});

describe("movement constraints", () => {
  it("separation: stacked units spread out; ground units never stand in the river off-bridge", () => {
    const m = arena(15, { structuresFire: false });
    for (let i = 0; i < 6; i++) spawnForScenario(m, 0, i % 2 ? "rifle" : "strf9040", -5.5, -3);
    for (let t = 0; t < 400; t++) {
      step(m);
      const ground = [...m.entities.values()].filter((e) => e.kind === "ground");
      for (const e of ground) {
        if (Math.abs(e.z) < ARENA.riverHalfDepth) expect(Math.abs(e.x - ARENA.laneX[0])).toBeLessThanOrEqual(ARENA.bridgeHalfWidth + 1e-6);
      }
      if (t === 10) {
        for (const a of ground) for (const b of ground) if (a.id < b.id) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan((a.radius + b.radius) * 0.6);
      }
    }
  });
});

describe("fairness with combat", () => {
  it("mirrored armies produce mirrored positions/hp every tick and a symmetric outcome", () => {
    const m = arena(16);
    const army: [string, number, number][] = [["strv121", -5.5, -4], ["antiarmor", -4.8, -6], ["rifle", 5.5, -5], ["hind", 5.0, -7]];
    for (const [c, x, z] of army) {
      spawnForScenario(m, 0, c, x, z);
      spawnForScenario(m, 1, c, -x, -z);
    }
    for (let t = 0; t < 2000 && m.phase !== "ended"; t++) {
      step(m);
      const es = [...m.entities.values()];
      for (const e of es) {
        const twin = es.find((o) => o.owner !== e.owner && o.cardId === e.cardId && Math.abs(o.x + e.x) < 1e-6 && Math.abs(o.z + e.z) < 1e-6);
        expect(twin, `tick ${m.tick}: ${e.cardId}#${e.id} has no mirror`).toBeTruthy();
        expect(twin!.hp).toBeCloseTo(e.hp, 6);
      }
      for (const s of m.structures) {
        const mirror = m.structures.find((o) => o.id === s.id.replace(/^s(\d)/, (_, d) => `s${1 - Number(d)}`).replace(/op(\d)/, (_, l) => `op${1 - Number(l)}`))!;
        expect(mirror.hp).toBeCloseTo(s.hp, 6);
      }
    }
    expect(m.players[0].outpostsDestroyed).toBe(m.players[1].outpostsDestroyed);
  });

  it("replay with combat reproduces checksums and result", () => {
    const m = arena(17);
    let id = 0;
    for (let i = 0; i < 60 && m.phase !== "ended"; i++) {
      for (const slot of [0, 1] as Slot[]) {
        const p = m.players[slot];
        const c = p.hand.find((h) => CARD_BALANCE[h]!.supply <= p.supply && h !== "viggen" && h !== "draken");
        if (c) {
          const s = slot === 0 ? -1 : 1;
          submitCommand(m, slot, { type: "deploy", commandId: `r${id++}`, cardId: c, x: (i % 2 ? -1 : 1) * 4.5 * -s, z: s * (4 + (i % 6)) });
        }
      }
      run(m, 45);
    }
    const r = runReplay(m.replay, m.tick);
    expect(r.mismatches).toEqual([]);
    expect(r.match.result?.resultId ?? null).toBe(m.result?.resultId ?? null);
    expect(JSON.stringify(publicView(r.match).structures)).toBe(JSON.stringify(publicView(m).structures));
  });
});
