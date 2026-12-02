import { describe, expect, it } from "vitest";
import { MATCH_RULES, STARTER_DECKS, SORTIE, ARENA, CARD_BALANCE, type Slot } from "@warline/content";
import { createMatch, forfeit, privateView, publicView, runReplay, setReady, step, submitCommand, type Match } from "../src/index.ts";

const decks = (): [string[], string[]] => [[...STARTER_DECKS.combinedArms], [...STARTER_DECKS.counterTempo]];

function started(seed = 42): Match {
  const m = createMatch({ matchId: "t", seed, decks: decks() });
  setReady(m, 0);
  setReady(m, 1);
  while (m.phase !== "regulation") step(m);
  return m;
}
function runTicks(m: Match, n: number) {
  for (let i = 0; i < n; i++) step(m);
}
let cid = 0;
function deploy(m: Match, slot: Slot, cardId: string, x: number, z: number, commandId = `c${++cid}`) {
  submitCommand(m, slot, { type: "deploy", commandId, cardId, x, z });
  step(m);
  return m.acks.find((a) => a.commandId === commandId)!;
}
/** A legal own-half ground point for a slot. */
const own = (slot: Slot, x = -5, dz = 5) => ({ x: slot === 0 ? x : -x, z: slot === 0 ? -dz : dz });

describe("lifecycle", () => {
  it("waits for both ready, then countdown then regulation", () => {
    const m = createMatch({ matchId: "t", seed: 1, decks: decks() });
    runTicks(m, 10);
    expect(m.phase).toBe("waiting");
    setReady(m, 0);
    runTicks(m, 5);
    expect(m.phase).toBe("waiting");
    setReady(m, 1);
    step(m);
    expect(m.phase).toBe("countdown");
    runTicks(m, MATCH_RULES.countdownTicks);
    expect(m.phase).toBe("regulation");
  });

  it("tied regulation goes to overtime, then a draw on equal tiebreak", () => {
    const m = started();
    runTicks(m, MATCH_RULES.regulationTicks);
    expect(m.phase).toBe("overtime");
    runTicks(m, MATCH_RULES.overtimeTicks);
    expect(m.phase).toBe("ended");
    expect(m.result).toMatchObject({ winner: null, reason: "draw" });
  });

  it("forfeit ends match with opponent as winner and is immutable", () => {
    const m = started();
    forfeit(m, 1);
    expect(m.result).toMatchObject({ winner: 0, reason: "forfeit" });
    const id = m.result!.resultId;
    forfeit(m, 0);
    runTicks(m, 20);
    expect(m.result!.resultId).toBe(id);
    expect(m.result!.winner).toBe(0);
  });
});

describe("supply", () => {
  it("starts at 5, regenerates 1 per regen interval, caps at 10", () => {
    const m = started();
    const R = MATCH_RULES.regenIntervalTicks;
    expect(m.players[0].supply).toBe(5);
    // The tick on which regulation begins is itself a regulation tick (1 of R).
    runTicks(m, R - 2);
    expect(m.players[0].supply).toBe(5);
    runTicks(m, 1);
    expect(m.players[0].supply).toBe(6);
    runTicks(m, R * 10);
    expect(m.players[0].supply).toBe(10);
  });
  it("accelerates in the last minute", () => {
    const m = started();
    runTicks(m, MATCH_RULES.regulationTicks - MATCH_RULES.fastRegenFromRemainingTicks);
    expect(privateView(m, 0).regenInterval).toBe(MATCH_RULES.regenIntervalFastTicks);
  });
});

describe("deploy command validation", () => {
  it("accepts a legal deploy atomically: supply, rotation, entity", () => {
    const m = started(7);
    const p = m.players[0];
    const card = p.hand.find((c) => c !== "viggen" && c !== "coverfire" && CARD_BALANCE[c]!.supply <= 5)!;
    const before = { hand: p.hand.slice(), next: p.queue[0], supply: p.supply };
    const pt = own(0);
    const ack = deploy(m, 0, card, pt.x, pt.z);
    expect(ack.status).toBe("accepted");
    expect(p.supply).toBe(before.supply - CARD_BALANCE[card]!.supply);
    expect(p.hand).toContain(before.next);
    expect(p.hand).not.toContain(card);
    expect(p.queue[p.queue.length - 1]).toBe(card);
    expect(m.entities.size).toBe(1);
  });

  it("rejects without mutating state: not in hand, insufficient supply, bad coords, wrong half, structure", () => {
    const m = started(9);
    const p = m.players[0];
    const snap = () => JSON.stringify({ hand: p.hand, q: p.queue, s: p.supply, n: m.entities.size });
    const s0 = snap();
    const notInHand = [...STARTER_DECKS.combinedArms].find((c) => !p.hand.includes(c))!;
    expect(deploy(m, 0, notInHand, -5, -5).reason).toBe("not_in_hand");
    expect(deploy(m, 0, p.hand[0]!, NaN, -5).reason).toBe("invalid_coordinates");
    expect(deploy(m, 0, p.hand[0]!, Infinity, -5).reason).toBe("invalid_coordinates");
    const ground = p.hand.find((c) => !["viggen", "draken", "coverfire", "barrage"].includes(c) && CARD_BALANCE[c]!.supply <= 5);
    if (ground) {
      expect(deploy(m, 0, ground, -5, 5).reason).toBe("wrong_half");
      expect(deploy(m, 0, ground, 50, -5).reason).toBe("out_of_bounds");
    }
    expect(deploy(m, 0, "nope", -5, -5).reason).toBe("unknown_card");
    // Drain supply then try
    p.supply = 1;
    const exp = p.hand.find((c) => CARD_BALANCE[c]!.supply > 1)!;
    const before = snap();
    expect(deploy(m, 0, exp, -5, -5).reason).toBe("insufficient_supply");
    expect(snap()).toBe(before);
    p.supply = 5;
    expect(JSON.parse(snap()).n).toBe(JSON.parse(s0).n);
  });

  it("rejects before the match starts", () => {
    const m = createMatch({ matchId: "t", seed: 3, decks: decks() });
    submitCommand(m, 0, { type: "deploy", commandId: "x", cardId: m.players[0].hand[0]!, x: -5, z: -5 });
    step(m);
    expect(m.acks[0]).toMatchObject({ status: "rejected", reason: "phase" });
  });

  it("duplicate commandId never charges or spawns twice", () => {
    const m = started(11);
    const p = m.players[0];
    p.supply = 10;
    const card = p.hand.find((c) => !["viggen", "coverfire", "draken"].includes(c))!;
    const a1 = deploy(m, 0, card, -5, -5, "dup");
    const supplyAfter = p.supply;
    const n = m.entities.size;
    // Retransmission (even with a different card) is deduplicated by id.
    const a2 = deploy(m, 0, p.hand[0]!, -5, -5, "dup");
    expect(a1.status).toBe("accepted");
    expect(a2.status).toBe("duplicate");
    expect(a2.original?.status).toBe("accepted");
    expect(p.supply).toBe(supplyAfter);
    expect(m.entities.size).toBe(n);
  });
});

describe("dedupe over a whole match", () => {
  it("an accepted id stays unusable after hundreds of rejected commands; replay still matches", () => {
    const m = started(12);
    const p = m.players[0];
    p.supply = 10;
    const card = p.hand.find((c) => !["viggen", "coverfire", "draken"].includes(c))!;
    expect(deploy(m, 0, card, -5, -6, "orig").status).toBe("accepted");
    for (let i = 0; i < 300; i++) submitCommand(m, 0, { type: "deploy", commandId: `junk${i}`, cardId: "nope", x: -5, z: -6 });
    step(m);
    p.supply = 10;
    const supply = p.supply;
    const n = m.entities.size;
    const again = deploy(m, 0, p.hand.find((c) => !["viggen", "coverfire", "draken"].includes(c))!, -5, -6, "orig");
    expect(again.status).toBe("duplicate");
    expect(p.supply).toBe(supply);
    expect(m.entities.size).toBe(n);
  });

  it("commands submitted after the result are answered with a phase rejection", () => {
    const m = started(14);
    forfeit(m, 0);
    submitCommand(m, 1, { type: "deploy", commandId: "late", cardId: m.players[1].hand[0]!, x: 5, z: 6 });
    step(m);
    expect(m.acks).toEqual([expect.objectContaining({ commandId: "late", status: "rejected", reason: "phase" })]);
  });
});

describe("fairness", () => {
  it("mirrored commands produce mirrored entity paths for both slots", () => {
    const m = createMatch({ matchId: "t", seed: 5, decks: [[...STARTER_DECKS.combinedArms], [...STARTER_DECKS.combinedArms]] });
    // Force identical hands so both can deploy the same card.
    m.players[1].hand = m.players[0].hand.slice();
    m.players[1].queue = m.players[0].queue.slice();
    setReady(m, 0);
    setReady(m, 1);
    while (m.phase !== "regulation") step(m);
    const card = m.players[0].hand.find((c) => ["strv121", "strf9040", "rifle", "antiarmor", "gepard", "hind"].includes(c))!;
    submitCommand(m, 0, { type: "deploy", commandId: "a", cardId: card, x: -4, z: -6 });
    submitCommand(m, 1, { type: "deploy", commandId: "b", cardId: card, x: 4, z: 6 });
    for (let i = 0; i < 400; i++) {
      step(m);
      const [e0, e1] = [...m.entities.values()];
      expect(e0!.x).toBeCloseTo(-e1!.x, 9);
      expect(e0!.z).toBeCloseTo(-e1!.z, 9);
    }
  });
});

describe("entities", () => {
  it("ground units cross only at their lane bridge and engage the enemy outpost", () => {
    const m = started(13);
    m.players[0].hand = ["jeep", "rifle", "strv121", "gepard"];
    deploy(m, 0, "jeep", 3, -6);
    const e = [...m.entities.values()][0]!;
    let crossedAt: number | null = null;
    let engaged = false;
    for (let i = 0; i < 600 && m.entities.has(e.id); i++) {
      const prevZ = e.z;
      step(m);
      if (prevZ < 0 && e.z >= 0) crossedAt = e.x;
      if (e.state === "engaging") engaged = true;
    }
    expect(crossedAt).not.toBeNull();
    expect(Math.abs(crossedAt! - ARENA.laneX[1])).toBeLessThanOrEqual(ARENA.bridgeHalfWidth);
    expect(engaged).toBe(true);
  });

  it("sortie: public warning, pass, exit, cleanup exactly once", () => {
    const m = started(17);
    m.players[0].hand = ["viggen", "rifle", "strv121", "gepard"];
    const ack = deploy(m, 0, "viggen", 2, 8);
    expect(ack.status).toBe("accepted");
    expect(m.events.some((ev) => ev.type === "sortie_warning")).toBe(true);
    const id = [...m.entities.keys()][0]!;
    const states: string[] = [];
    let expired = 0;
    for (let i = 0; i < SORTIE.warningTicks + SORTIE.passTicks + SORTIE.exitTicks + 5; i++) {
      step(m);
      const e = m.entities.get(id);
      if (e && states[states.length - 1] !== e.state) states.push(e.state);
      expired += m.events.filter((ev) => ev.type === "expired" && ev.entityId === id).length;
    }
    expect(states).toEqual(["warning", "pass", "exit"]);
    expect(expired).toBe(1);
    expect(m.entities.has(id)).toBe(false);
  });

  it("viggen and draken can target either half (owner decision)", () => {
    const m = started(19);
    m.players[0].hand = ["viggen", "draken", "strv121", "gepard"];
    m.players[0].supply = 10;
    expect(deploy(m, 0, "viggen", 2, -8).reason).toBeUndefined();
    expect(deploy(m, 0, "draken", 2, -8).status).toBe("accepted");
  });

  it("emplacement expires after its lifetime", () => {
    const m = started(23);
    m.players[0].hand = ["bunker", "rifle", "strv121", "gepard"];
    deploy(m, 0, "bunker", -3, -6);
    runTicks(m, CARD_BALANCE.bunker!.lifetimeTicks! - 1);
    expect(m.entities.size).toBe(1);
    runTicks(m, 1);
    expect(m.entities.size).toBe(0);
  });
});

describe("projection & replay", () => {
  it("public view never contains hands or supply", () => {
    const m = started();
    const json = JSON.stringify(publicView(m));
    expect(json).not.toMatch(/hand|supply|queue/i);
    const pv = privateView(m, 0);
    expect(pv.hand).toHaveLength(4);
  });

  it("replay reproduces checksums", () => {
    const m = started(31);
    for (let i = 0; i < 30; i++) {
      for (const slot of [0, 1] as Slot[]) {
        const p = m.players[slot];
        const c = p.hand.find((id) => CARD_BALANCE[id]!.supply <= p.supply);
        if (c && i % 3 === slot) {
          const pt = c === "viggen" ? { x: slot === 0 ? 2 : -2, z: slot === 0 ? 8 : -8 } : own(slot, (i % 2 ? -1 : 1) * 4, 4 + (i % 5));
          submitCommand(m, slot, { type: "deploy", commandId: `r${i}-${slot}`, cardId: c, x: pt.x, z: pt.z });
        }
      }
      runTicks(m, 40);
    }
    expect(m.replay.inputs.filter((x) => x.kind === "command").length).toBeGreaterThan(5);
    const { mismatches, match } = runReplay(m.replay, m.tick);
    expect(mismatches).toEqual([]);
    expect(match.tick).toBe(m.tick);
  });
});
