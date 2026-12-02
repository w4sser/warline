/** Owner requests 2026-12-02: placement snapping, Viggen anywhere, Artillery Barrage, sudden death. */
import { describe, expect, it } from "vitest";
import { ARENA, BARRAGE, CARD_BALANCE, MATCH_RULES, STARTER_DECKS, TOWER_CHIP_MULTIPLIER, checkPlacement, resolvePlacement } from "@warline/content";
import { createMatch, privateView, setReady, spawnForScenario, step, submitCommand, type Match, type SimEvent } from "../src/index.ts";

function started(): Match {
  const m = createMatch({ matchId: "own", seed: 3, decks: [[...STARTER_DECKS.combinedArms], [...STARTER_DECKS.counterTempo]] });
  for (const s of m.structures) s.weapon = null;
  setReady(m, 0);
  setReady(m, 1);
  while (m.phase !== "regulation") step(m);
  return m;
}

describe("placement snapping", () => {
  it("a drop on top of an own Outpost snaps to the nearest legal point (mirror-fair)", () => {
    const z0 = -ARENA.outpost.z;
    expect(checkPlacement(0, "rifle", -5.5, z0).ok).toBe(false);
    const a = resolvePlacement(0, "rifle", -5.5, z0);
    const b = resolvePlacement(1, "rifle", 5.5, -z0);
    expect(a.ok && b.ok).toBe(true);
    if (a.ok && b.ok) {
      expect(a.snapped).toBe(true);
      expect(checkPlacement(0, "rifle", a.x, a.z).ok).toBe(true);
      expect(Math.hypot(a.x + 5.5, a.z - z0)).toBeLessThanOrEqual(2.6);
      expect(b.x).toBeCloseTo(-a.x, 9);
      expect(b.z).toBeCloseTo(-a.z, 9);
    }
  });

  it("the server deploys at the snapped point instead of rejecting", () => {
    const m = started();
    m.players[0].hand = ["rifle", "strv121", "antiarmor", "gepard"];
    m.players[0].supply = 10;
    submitCommand(m, 0, { type: "deploy", commandId: "c1", cardId: "rifle", x: -5.5, z: -ARENA.outpost.z });
    step(m);
    expect(m.acks.find((a) => a.commandId === "c1")?.status ?? "accepted").toBe("accepted");
    expect([...m.entities.values()].some((e) => e.cardId === "rifle" && e.owner === 0)).toBe(true);
  });

  it("wrong half is still a rejection (no snapping across the river)", () => {
    expect(resolvePlacement(0, "rifle", -5.5, 6).ok).toBe(false);
  });
});

describe("Viggen anywhere", () => {
  it("can be placed on the owner's own half too", () => {
    expect(checkPlacement(0, "viggen", -5.5, -6).ok).toBe(true);
  });
});

describe("Artillery Barrage", () => {
  it("warns, then impacts exactly BARRAGE.impacts times on enemy ground units only; HQ only chipped", () => {
    const m = started();
    const foe = spawnForScenario(m, 1, "rifle", 2, 6);
    foe.speed = 0;
    const friend = spawnForScenario(m, 0, "rifle", 2.4, 6.2);
    friend.speed = 0;
    foe.weapon = null;
    friend.weapon = null;
    const b = spawnForScenario(m, 0, "barrage", 2, 6);
    spawnForScenario(m, 0, "barrage", 0, ARENA.hq.z);
    const evs: SimEvent[] = [];
    for (let i = 0; i < 20 * 5; i++) {
      step(m);
      evs.push(...m.events);
    }
    const imp = evs.filter((e) => e.type === "barrage_impact" && e.entityId === b.id);
    expect(imp).toHaveLength(BARRAGE.impacts);
    expect(imp[0]!.tick - b.spawnTick).toBe(BARRAGE.warningTicks);
    expect(m.entities.has(foe.id)).toBe(false); // 3 × 140 > 360
    expect(friend.hp).toBe(CARD_BALANCE.rifle!.hp);
    const hq = m.structures.find((s) => s.id === "s1-hq")!;
    expect(hq.hp).toBeCloseTo(hq.maxHp - BARRAGE.impacts * BARRAGE.damage.structure * TOWER_CHIP_MULTIPLIER, 6);
    expect(m.entities.has(b.id)).toBe(false);
  });
});

describe("sudden death overtime", () => {
  it("first new structure damage in overtime wins", () => {
    const m = createMatch({ matchId: "sd", seed: 4, decks: [[...STARTER_DECKS.combinedArms], [...STARTER_DECKS.counterTempo]], timing: { regulationTicks: 40, overtimeTicks: 400 } });
    for (const s of m.structures) s.weapon = null;
    setReady(m, 0);
    setReady(m, 1);
    while (m.phase !== "overtime") step(m);
    step(m);
    expect(m.phase).toBe("overtime");
    m.structures.find((s) => s.id === "s1-op0")!.hp -= 10;
    step(m);
    expect(m.result?.winner).toBe(0);
    expect(m.result?.reason).toBe("sudden_death");
  });
});

describe("overtime economy and final tiebreak", () => {
  const ot = () => {
    const m = createMatch({ matchId: "ot", seed: 5, decks: [[...STARTER_DECKS.combinedArms], [...STARTER_DECKS.counterTempo]], timing: { regulationTicks: 40, overtimeTicks: 60 } });
    for (const s of m.structures) s.weapon = null;
    setReady(m, 0);
    setReady(m, 1);
    while (m.phase !== "overtime") step(m);
    return m;
  };
  it("Supply comes twice as fast in overtime as in the last minute", () => {
    const m = ot();
    expect(privateView(m, 0).regenInterval).toBe(MATCH_RULES.regenIntervalOvertimeTicks);
    expect(MATCH_RULES.regenIntervalOvertimeTicks * 2).toBeLessThanOrEqual(MATCH_RULES.regenIntervalFastTicks + 1);
  });
  it("after overtime, the player whose weakest structure is lower loses; untouched is a draw", () => {
    const m = ot();
    const op = (id: string) => m.structures.find((s) => s.id === id)!;
    // Same total damage fraction both ways (sudden death stays tied), different weakest structure.
    op("s0-op0").hp -= op("s0-op0").maxHp * 0.125;
    op("s0-op1").hp -= op("s0-op1").maxHp * 0.125;
    op("s1-op0").hp -= op("s1-op0").maxHp * 0.25;
    while (m.phase !== "ended") step(m);
    expect(m.result).toEqual(expect.objectContaining({ winner: 0, reason: "tiebreak_lowest_structure" }));
    const m2 = ot();
    while (m2.phase !== "ended") step(m2);
    expect(m2.result?.reason).toBe("draw");
  });
});

describe("Draken gun run (owner request)", () => {
  it("with no enemy air anywhere, it strafes the marked ground on arrival", () => {
    const m = started();
    const j = spawnForScenario(m, 1, "jeep", 2, 6);
    j.speed = 0;
    j.weapon = null;
    spawnForScenario(m, 0, "draken", 2, 6);
    const evs: SimEvent[] = [];
    for (let i = 0; i < 20 * 6; i++) {
      step(m);
      evs.push(...m.events);
    }
    expect(evs.some((e) => e.type === "sortie_release")).toBe(true);
    expect(j.hp).toBe(CARD_BALANCE.jeep!.hp - 200);
  });
});
