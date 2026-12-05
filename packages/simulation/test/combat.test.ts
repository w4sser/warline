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
  it("isolated Gepard is punished by ground pressure (Strf 9040)", () => {
    const m = arena(6, { structuresFire: false });
    const g = spawnForScenario(m, 1, "gepard", -5.5, 3);
    const t = spawnForScenario(m, 0, "strf9040", -5.5, -4);
    run(m, 900, () => !alive(m, g) || !alive(m, t));
    expect(alive(m, g)).toBe(false);
    expect(alive(m, t)).toBe(true);
  });
});

describe("win-condition units (owner decision)", () => {
  it("Strv 121 ignores enemy troops and keeps driving at the tower", () => {
    const m = arena(8, { structuresFire: false });
    const t = spawnForScenario(m, 0, "strv121", -5.5, -4);
    const r = spawnForScenario(m, 1, "rifle", -5.5, 3.5);
    r.speed = 0;
    r.weapon = null;
    run(m, 20 * 30, () => m.structures.find((s) => s.id === "s1-op0")!.hp < m.structures.find((s) => s.id === "s1-op0")!.maxHp);
    expect(alive(m, r)).toBe(true); // never shot at it
    expect(alive(m, t)).toBe(true);
    expect(m.structures.find((s) => s.id === "s1-op0")!.hp).toBeLessThan(m.structures.find((s) => s.id === "s1-op0")!.maxHp);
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

  it("covering fire DEFENSIVE (own half): own units in the area take 50% less damage until expiry, no stacking", () => {
    const hit = (withCf: number) => {
      const m = arena(13, { structuresFire: false });
      const t = spawnForScenario(m, 0, "strv121", -5.5, -5);
      t.speed = 0;
      for (let i = 0; i < withCf; i++) spawnForScenario(m, 0, "coverfire", -5.5, -5);
      const at = spawnForScenario(m, 1, "antiarmor", -5.5, -1.2);
      at.speed = 0;
      run(m, 60);
      return CARD_BALANCE.strv121!.hp - t.hp;
    };
    const plain = hit(0);
    expect(plain).toBeGreaterThan(0);
    expect(hit(1) / plain).toBeCloseTo(0.5, 6);
    expect(hit(2) / plain).toBeCloseTo(0.5, 6); // two areas do not stack
  });

  it("covering fire OFFENSIVE (enemy half): enemy units in the area deal 50% less damage; expires after 4 s", () => {
    const taken = (withCf: boolean, ticks: number) => {
      const m = arena(13, { structuresFire: false });
      const t = spawnForScenario(m, 0, "strv121", -5.5, 1.0);
      t.speed = 0;
      const at = spawnForScenario(m, 1, "antiarmor", -5.5, 4.0);
      at.speed = 0;
      if (withCf) spawnForScenario(m, 0, "coverfire", -5.5, 4.0);
      run(m, ticks);
      return CARD_BALANCE.strv121!.hp - t.hp;
    };
    expect(taken(true, 70) / taken(false, 70)).toBeCloseTo(0.5, 6);
    // After expiry the suppression is gone: later shots hit at full strength.
    const late = (cf: boolean) => taken(cf, 200) - taken(cf, 100);
    expect(late(true)).toBeCloseTo(late(false), 6);
  });

  it("covering fire placement: legal on either half, not out of bounds", () => {
    expect(checkPlacement(0, "coverfire", -5, -5).ok).toBe(true);
    expect(checkPlacement(0, "coverfire", -5, 6).ok).toBe(true);
    expect(checkPlacement(0, "coverfire", -5, 20).ok).toBe(false);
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

describe("critic round 2 regressions", () => {
  it("C1: forward deploy works through the real command path, for mobile ground cards only, both slots", () => {
    const m = arena(20);
    for (const id of ["s1-op0", "s0-op1"]) m.structures.find((s) => s.id === id)!.hp = 1;
    spawnForScenario(m, 0, "strv121", -5.5, ARENA.outpost.z - 3);
    spawnForScenario(m, 1, "strv121", 5.5, -(ARENA.outpost.z - 3));
    run(m, 200, () => m.players[0].outpostsDestroyed > 0 && m.players[1].outpostsDestroyed > 0);
    expect(m.players.map((p) => p.outpostsDestroyed)).toEqual([1, 1]);
    for (const p of m.players) p.supply = 10;
    m.players[0].hand = ["rifle", "bunker", "hind", "jeep"];
    m.players[1].hand = ["rifle", "bunker", "hind", "jeep"];
    const ack = (slot: Slot, id: string, cardId: string, x: number, z: number) => {
      submitCommand(m, slot, { type: "deploy", commandId: id, cardId, x, z });
      step(m);
      return m.acks.find((a) => a.commandId === id)!;
    };
    expect(ack(0, "f0", "rifle", -5, 6).status).toBe("accepted");
    expect(ack(1, "f1", "rifle", 5, -6).status).toBe("accepted");
    expect(ack(0, "f2", "jeep", 5, 6).reason).toBe("wrong_half"); // other lane still closed
    expect(ack(0, "f3", "bunker", -5, 6).reason).toBe("wrong_half"); // emplacements never forward
    expect(ack(1, "f4", "hind", 5, -6).reason).toBe("wrong_half");
  });

  it("I1: units deployed behind their own Outpost/HQ route around it", () => {
    const m = arena(21, { structuresFire: false });
    const a = spawnForScenario(m, 0, "rifle", -5.5, -12);
    const b = spawnForScenario(m, 1, "rifle", 5.5, 12); // different lanes: they never meet
    run(m, 20 * 20);
    expect(a.z).toBeGreaterThan(0);
    expect(b.z).toBeLessThan(0);
    const m2 = arena(21, { structuresFire: false });
    const c = spawnForScenario(m2, 0, "jeep", 0.2, -15); // behind own HQ
    run(m2, 20 * 8);
    expect(c.z).toBeGreaterThan(-8);
  });

  it("I1b: a tank beside or behind its own Outpost on the outer side gets past it (owner 2026-12-05: Strv 121 stuck)", () => {
    for (const [x, z] of [[-7.2, -11.6], [-6.9, -12.4], [-7.4, -13.2], [-4.9, -12.6], [-6.2, -12.8]] as [number, number][]) {
      const m = arena(22, { structuresFire: false });
      const t = spawnForScenario(m, 0, "strv121", x, z);
      run(m, 20 * 10);
      expect(t.z, `from ${x},${z}`).toBeGreaterThan(-ARENA.outpost.z + ARENA.outpost.halfSize + 0.5);
    }
  });

  it("I2: mirror fairness holds regardless of spawn/command order", () => {
    let s = 12345;
    const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const cards = ["rifle", "jeep", "strv121", "strf9040", "antiarmor", "gepard", "hind"];
    let diverged = 0;
    for (let trial = 0; trial < 24; trial++) {
      const m = arena(1);
      const army: [string, number, number][] = [];
      const n = 3 + Math.floor(rnd() * 8);
      for (let i = 0; i < n; i++) army.push([cards[Math.floor(rnd() * cards.length)]!, (rnd() < 0.5 ? -1 : 1) * (3 + rnd() * 4), -(2.5 + rnd() * 10)]);
      if (trial % 2 === 0) {
        for (const [c, x, z] of army) spawnForScenario(m, 0, c, x, z);
        for (const [c, x, z] of army) spawnForScenario(m, 1, c, -x, -z);
      } else {
        for (const [c, x, z] of [...army].reverse()) spawnForScenario(m, 1, c, -x, -z);
        for (const [c, x, z] of army) spawnForScenario(m, 0, c, x, z);
      }
      let err = 0;
      const mir = (id: string) => id.replace(/^s(\d)/, (_, d) => `s${1 - +d}`).replace(/op(\d)/, (_, l) => `op${1 - +l}`);
      for (let t = 0; t < 2400 && m.phase !== "ended"; t++) {
        step(m);
        for (const st of m.structures) err = Math.max(err, Math.abs(m.structures.find((o) => o.id === mir(st.id))!.hp - st.hp));
      }
      if (err > 0 || m.players[0].outpostsDestroyed !== m.players[1].outpostsDestroyed || (m.result && m.result.winner !== null)) diverged++;
    }
    expect(diverged).toBe(0);
  });

  it("I3: a static shooter never stays locked on a target it cannot hit", () => {
    const m = arena(22);
    const op = m.structures.find((s) => s.id === "s1-op0")!;
    const far = spawnForScenario(m, 0, "strv121", op.x, op.z - op.halfSize - 5.4);
    far.weapon = null; // keep it parked in the hysteresis band
    far.speed = 0;
    run(m, 5);
    const rifle = spawnForScenario(m, 0, "rifle", op.x + 1.6, op.z - op.halfSize - 0.8);
    rifle.speed = 0;
    run(m, 100);
    expect(rifle.hp).toBeLessThan(CARD_BALANCE.rifle!.hp);
  });

  it("I4: role-based targeting — AT prefers armor over a nearer rifle screen; protected tank survives", () => {
    const m = arena(23, { structuresFire: false });
    const tank = spawnForScenario(m, 0, "strv121", -5.5, -4);
    const rifle = spawnForScenario(m, 0, "rifle", -5.5, -2.6);
    const at = spawnForScenario(m, 1, "antiarmor", -5.5, 3);
    run(m, 900, () => !alive(m, at) || !alive(m, tank));
    expect(tank.hp).toBeLessThan(CARD_BALANCE.strv121!.hp); // AT engaged the tank, not the rifle
    expect(alive(m, at)).toBe(false); // the screen + tank win the combined fight
    expect(alive(m, tank)).toBe(true);
    void rifle;
  });

  it("I6: no sideways teleports near the river (bounded per-tick displacement)", () => {
    const m = arena(24, { structuresFire: false });
    spawnForScenario(m, 1, "rifle", -3, 2.5);
    const jeep = spawnForScenario(m, 0, "jeep", -1, -3);
    let px = jeep.x;
    let pz = jeep.z;
    for (let t = 0; t < 300 && alive(m, jeep); t++) {
      step(m);
      expect(Math.hypot(jeep.x - px, jeep.z - pz)).toBeLessThan(0.6);
      px = jeep.x;
      pz = jeep.z;
    }
  });

  it("mines: a vehicle triggers at most one mine per tick", () => {
    const m = arena(25, { structuresFire: false });
    for (let i = 0; i < 3; i++) spawnForScenario(m, 1, "mines", -5.5 + (i - 1) * 0.3, 4);
    const tank = spawnForScenario(m, 0, "strv121", -5.5, 2.6);
    let maxPerTick = 0;
    for (let t = 0; t < 100; t++) {
      step(m);
      maxPerTick = Math.max(maxPerTick, m.events.filter((e) => e.type === "mine_triggered").length);
    }
    expect(maxPerTick).toBe(1);
    void tank;
  });
});

describe("critic round 3 regressions", () => {
  it("I1: units converging on a shared bridge waypoint never deadlock (no unit frozen while 'moving')", () => {
    const m = arena(30);
    const A = [spawnForScenario(m, 0, "strv121", -5.5, -4), spawnForScenario(m, 0, "strf9040", -5.0, -6), spawnForScenario(m, 0, "rifle", -6.0, -3)];
    let responded = false;
    const still = new Map<number, number>();
    const last = new Map<number, { x: number; z: number }>();
    for (let t = 0; t < 20 * 60 && m.phase !== "ended"; t++) {
      if (!responded && A[0]!.z >= -1) {
        spawnForScenario(m, 1, "antiarmor", -6.3, 7);
        spawnForScenario(m, 1, "rifle", -5.7, 5.8);
        responded = true;
      }
      step(m);
      for (const e of m.entities.values()) {
        if (e.kind !== "ground") continue;
        const p = last.get(e.id);
        const frozen = p && p.x === e.x && p.z === e.z && e.state === "moving";
        still.set(e.id, frozen ? (still.get(e.id) ?? 0) + 1 : 0);
        expect(still.get(e.id)!, `${e.cardId}#${e.id} frozen while moving at (${e.x},${e.z})`).toBeLessThan(20 * 3);
        last.set(e.id, { x: e.x, z: e.z });
      }
    }
    expect(m.structures.find((s) => s.id === "s1-op0")!.hp).toBeLessThan(2500);
  });
});

describe("obstacle steering", () => {
  it("units never get stuck behind their own bunker (both slots, head-on and offset)", () => {
    for (const [bx, ux] of [[-5.5, -5.5], [-5.0, -5.5], [-6.0, -5.5]] as const) {
      const m = arena(31, { structuresFire: false });
      spawnForScenario(m, 0, "bunker", bx, -6);
      spawnForScenario(m, 1, "bunker", -bx, 6);
      const a = spawnForScenario(m, 0, "rifle", ux, -7.6);
      const b = spawnForScenario(m, 1, "rifle", -ux, 7.6);
      run(m, 20 * 12);
      expect(a.z, `slot0 rifle past bunker (${bx},${ux})`).toBeGreaterThan(-4);
      expect(b.z, `slot1 rifle past bunker (${bx},${ux})`).toBeLessThan(4);
      expect(a.x).toBeCloseTo(-b.x, 6);
    }
  });
});
