/** TECH-4 sortie rules (brief: lifecycle, one attack, cancellation, no HQ damage, AA, ties). */
import { describe, expect, it } from "vitest";
import { ARENA, CARD_BALANCE, SORTIES, STARTER_DECKS, STRUCTURE_HP, TOWER_CHIP_MULTIPLIER } from "@warline/content";
import { createMatch, setReady, spawnForScenario, step, type Match, type SimEvent } from "../src/index.ts";
import { sortieTick } from "../src/sortie.ts";

function arena(opts: { structuresFire?: boolean } = {}): Match {
  const m = createMatch({ matchId: "air", seed: 1, decks: [[...STARTER_DECKS.combinedArms], [...STARTER_DECKS.counterTempo]] });
  if (opts.structuresFire === false) for (const s of m.structures) s.weapon = null;
  setReady(m, 0);
  setReady(m, 1);
  while (m.phase !== "regulation") step(m);
  return m;
}
function runCollect(m: Match, ticks: number): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < ticks && m.phase !== "ended"; i++) {
    step(m);
    out.push(...m.events);
  }
  return out;
}
const ofType = <T extends SimEvent["type"]>(evs: SimEvent[], t: T) => evs.filter((e) => e.type === t) as Extract<SimEvent, { type: T }>[];

describe("strike sortie (Viggen)", () => {
  it("public warning, then exactly one release that hits clustered ground units in the area", () => {
    const m = arena({ structuresFire: false });
    const units = [spawnForScenario(m, 1, "rifle", 2, 6), spawnForScenario(m, 1, "rifle", 2.8, 6.4), spawnForScenario(m, 1, "strv121", 1.5, 6.8)];
    for (const u of units) u.speed = 0;
    const far = spawnForScenario(m, 1, "rifle", -6, 6);
    far.speed = 0;
    const v = spawnForScenario(m, 0, "viggen", 2, 6.4);
    expect(v.state).toBe("warning");
    const evs = runCollect(m, 20 * 8);
    const rel = ofType(evs, "sortie_release");
    expect(rel).toHaveLength(1);
    expect(rel[0]!.tick - v.spawnTick).toBeGreaterThanOrEqual(SORTIES.viggen!.warningTicks);
    expect(units[0]!.hp).toBeLessThan(CARD_BALANCE.rifle!.hp);
    expect(units[2]!.hp).toBe(CARD_BALANCE.strv121!.hp - SORTIES.viggen!.damage!.armor!);
    expect(far.hp).toBe(CARD_BALANCE.rifle!.hp);
    expect(m.entities.has(v.id)).toBe(false); // cleaned up after exit
  });

  it("chips towers incl. the HQ at TOWER_CHIP_MULTIPLIER (owner decision)", () => {
    const m = arena({ structuresFire: false });
    spawnForScenario(m, 0, "viggen", 0, ARENA.hq.z);
    spawnForScenario(m, 0, "viggen", -5.5, ARENA.outpost.z);
    runCollect(m, 20 * 8);
    const hq = m.structures.find((s) => s.id === "s1-hq")!;
    expect(hq.hp).toBeCloseTo(hq.maxHp - SORTIES.viggen!.damage!.structure! * TOWER_CHIP_MULTIPLIER, 6);
    expect(m.structures.find((s) => s.id === "s1-op0")!.hp).toBeCloseTo(STRUCTURE_HP.outpost - SORTIES.viggen!.damage!.structure! * TOWER_CHIP_MULTIPLIER, 6);
  });

  it("defensive structures never engage sorties; dedicated AA can shoot one down before release", () => {
    const a = arena();
    const v1 = spawnForScenario(a, 0, "viggen", -5.5, ARENA.outpost.z - 2);
    const ev1 = runCollect(a, 20 * 8);
    expect(ofType(ev1, "sortie_release")).toHaveLength(1); // outpost under the route did not shoot it
    void v1;
    const b = arena({ structuresFire: false });
    const g = spawnForScenario(b, 1, "gepard", 2, 9);
    g.speed = 0;
    const v2 = spawnForScenario(b, 0, "viggen", 2, 12);
    const ev2 = runCollect(b, 20 * 8);
    expect(ofType(ev2, "sortie_release")).toHaveLength(0);
    expect(ofType(ev2, "destroyed").some((e) => e.entityId === v2.id)).toBe(true);
  });

  it("two consecutive strikes each release exactly once", () => {
    const m = arena({ structuresFire: false });
    spawnForScenario(m, 0, "viggen", 2, 6);
    runCollect(m, 10);
    spawnForScenario(m, 0, "viggen", -2, 6);
    const evs = runCollect(m, 20 * 8);
    expect(ofType(evs, "sortie_release").map((e) => e.entityId).sort()).toHaveLength(2);
    expect(new Set(ofType(evs, "sortie_release").map((e) => e.entityId)).size).toBe(2);
  });
});

describe("interception sortie (Draken)", () => {
  it("committed during the strike's warning, it intercepts before release: no damage", () => {
    const m = arena({ structuresFire: false });
    const target = spawnForScenario(m, 1, "strv121", 2, 6);
    target.speed = 0;
    const v = spawnForScenario(m, 0, "viggen", 2, 6);
    runCollect(m, 10); // defender reacts 0.5 s into the 2 s warning
    spawnForScenario(m, 1, "draken", 2, 3);
    const evs = runCollect(m, 20 * 8);
    const icpt = ofType(evs, "intercepted");
    expect(icpt).toHaveLength(1);
    expect(icpt[0]!.targetId).toBe(v.id);
    expect(icpt[0]!.beforeRelease).toBe(true);
    expect(ofType(evs, "sortie_release")).toHaveLength(0);
    expect(target.hp).toBe(CARD_BALANCE.strv121!.hp);
  });

  it("a late interceptor cannot undo a resolved strike", () => {
    const m = arena({ structuresFire: false });
    const target = spawnForScenario(m, 1, "strv121", 2, 6);
    target.speed = 0;
    spawnForScenario(m, 0, "viggen", 2, 6);
    const early = runCollect(m, 20 * 4);
    expect(ofType(early, "sortie_release")).toHaveLength(1);
    const hpAfter = target.hp;
    spawnForScenario(m, 1, "draken", 2, 9);
    runCollect(m, 20 * 6);
    expect(target.hp).toBe(hpAfter);
  });

  it("exact-tick tie: interception and release in the same tick → interception wins", () => {
    const m = arena({ structuresFire: false });
    const v = spawnForScenario(m, 0, "viggen", 2, 6);
    const d = spawnForScenario(m, 1, "draken", 2, 6);
    // Fast-forward both into position deterministically: Draken holding over its point,
    // Viggen one step short of its release point (inside the Draken's radius).
    for (const s of [v, d]) s.state = "pass";
    d.progress = d.releaseAt!;
    d.x = 2;
    d.z = 6;
    d.expiresTick = m.tick + 30;
    v.progress = v.releaseAt! - 1e-9;
    m.events = [];
    sortieTick(m, []);
    expect(m.events.some((e) => e.type === "intercepted")).toBe(true);
    expect(m.events.some((e) => e.type === "sortie_release")).toBe(false);
  });

  it("exact-tick tie with AA: a strike doomed by queued AA damage releases nothing", () => {
    const m = arena({ structuresFire: false });
    const v = spawnForScenario(m, 0, "viggen", 2, 6);
    v.state = "pass";
    v.progress = v.releaseAt! - 1e-9;
    m.events = [];
    sortieTick(m, [{ ref: { kind: "entity", id: v.id }, amount: v.hp }]);
    expect(m.events.some((e) => e.type === "sortie_release")).toBe(false);
    expect(m.events.some((e) => e.type === "sortie_missed" && e.reason === "cancelled")).toBe(true);
  });

  it("hard-counters an exposed Hind in its window; misses cleanly with no target; one attack only", () => {
    const m = arena({ structuresFire: false });
    const hind = spawnForScenario(m, 0, "hind", -5.5, 3);
    hind.speed = 0;
    spawnForScenario(m, 1, "draken", -5.5, 3);
    const evs = runCollect(m, 20 * 6);
    expect(ofType(evs, "intercepted")).toHaveLength(1);
    expect(m.entities.has(hind.id)).toBe(false);
    const m2 = arena({ structuresFire: false });
    const d2 = spawnForScenario(m2, 1, "draken", 4, -4);
    const ev2 = runCollect(m2, 20 * 6);
    expect(ofType(ev2, "sortie_missed").filter((e) => e.entityId === d2.id)).toHaveLength(1);
    expect(ofType(ev2, "intercepted")).toHaveLength(0);
  });

  it("fighter vs fighter has no infinite chain: each spends its single attack at most once", () => {
    const m = arena({ structuresFire: false });
    spawnForScenario(m, 0, "draken", 1, 1);
    spawnForScenario(m, 1, "draken", 1, 1);
    const evs = runCollect(m, 20 * 8);
    const byShooter = new Map<number, number>();
    for (const e of ofType(evs, "intercepted")) byShooter.set(e.by, (byShooter.get(e.by) ?? 0) + 1);
    for (const n of byShooter.values()) expect(n).toBe(1);
    expect([...m.entities.values()].filter((e) => e.kind === "sortie")).toHaveLength(0);
  });
});

describe("air fairness", () => {
  it("mirrored Draken vs Draken: same result whichever seat's command arrived first (both trade)", () => {
    const outcome = (firstSlot: 0 | 1) => {
      const m = arena({ structuresFire: false });
      const a = spawnForScenario(m, firstSlot, "draken", firstSlot === 0 ? 1 : -1, firstSlot === 0 ? 1 : -1);
      const b = spawnForScenario(m, firstSlot === 0 ? 1 : 0, "draken", firstSlot === 0 ? -1 : 1, firstSlot === 0 ? -1 : 1);
      const evs = runCollect(m, 20 * 6);
      const by = (slot: 0 | 1) => ofType(evs, "intercepted").filter((e) => e.owner === slot).length;
      void a; void b;
      return [by(0), by(1)];
    };
    expect(outcome(0)).toEqual(outcome(1));
    expect(outcome(0)[0]).toBe(outcome(0)[1]);
  });

  it("a Draken killed by AA in the same tick does not intercept", () => {
    const m = arena({ structuresFire: false });
    const v = spawnForScenario(m, 0, "viggen", 2, 6);
    const d = spawnForScenario(m, 1, "draken", 2, 6);
    for (const s of [v, d]) s.state = "pass";
    d.progress = d.releaseAt!;
    d.expiresTick = m.tick + 30;
    v.progress = v.releaseAt! - 1e-9;
    m.events = [];
    sortieTick(m, [{ ref: { kind: "entity", id: d.id }, amount: d.hp }]);
    expect(m.events.some((e) => e.type === "intercepted")).toBe(false);
    expect(m.events.some((e) => e.type === "sortie_release")).toBe(true);
  });

  it("AA kill before the release tick tells the owner the strike was cancelled", () => {
    const m = arena({ structuresFire: false });
    const g = spawnForScenario(m, 1, "gepard", 2, 9);
    g.speed = 0;
    const v = spawnForScenario(m, 0, "viggen", 2, 12);
    const evs = runCollect(m, 20 * 8);
    expect(ofType(evs, "sortie_missed").some((e) => e.entityId === v.id && e.reason === "cancelled")).toBe(true);
  });

  it("Draken destroys a full-hp Hind outright (bypasses the damage/shield path)", () => {
    const m = arena({ structuresFire: false });
    const hind = spawnForScenario(m, 0, "hind", -5.5, 3);
    hind.speed = 0;
    spawnForScenario(m, 1, "draken", -5.5, 3);
    runCollect(m, 20 * 6);
    expect(m.entities.has(hind.id)).toBe(false);
  });

  it("mirrored strikes and interceptions give mirrored results", () => {
    const m = arena({ structuresFire: false });
    const u0 = spawnForScenario(m, 0, "strv121", -2, -6);
    const u1 = spawnForScenario(m, 1, "strv121", 2, 6);
    u0.speed = 0;
    u1.speed = 0;
    spawnForScenario(m, 1, "viggen", -2, -6);
    spawnForScenario(m, 0, "viggen", 2, 6);
    runCollect(m, 20 * 8);
    expect(u0.hp).toBe(u1.hp);
    expect(u0.hp).toBeLessThan(CARD_BALANCE.strv121!.hp);
  });
});
