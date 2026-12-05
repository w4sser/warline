/**
 * Server-side bot commander (TECH-3). Uses ONLY legal information: its own private view and the
 * public view. Submits the same commands as a human, through the same queue and validation.
 *
 * Behaviour: assess threats per lane on its half → answer with the best affordable counter from
 * hand (derived from authored damage profiles), placed in the threatened lane between the threat
 * and its Outpost; otherwise bank Supply and launch planned pushes (anchor + support) in the lane
 * where the opponent is weaker; use utility (mines/bunker/covering fire) situationally; cycle
 * inert cards when Supply is capped. Difficulty = reaction delay and decision noise, never stats
 * or income.
 */
import { SORTIES, ARENA, structureDefs, CARD_BALANCE, WEAPONS, checkPlacement, forwardSign, getCard, targetClassOf, type Slot, type TargetClass } from "@warline/content";
import type { PrivateView, PublicView } from "@warline/simulation";
import type { DeployCardMsg } from "@warline/protocol";

interface Threat {
  lane: 0 | 1;
  value: number;
  /** Depth into our half (own frame, metres from the river; negative = still on their side). */
  depth: number;
  x: number;
  byClass: Partial<Record<TargetClass, number>>;
  lead: { x: number; z: number; cls: TargetClass };
}

const PUSH_ANCHORS = ["strv121", "strf9040", "hind"];
const SUPPORT = ["rifle", "gepard", "antiarmor", "jeep", "strf9040"];

export type BotLevel = "easy" | "normal" | "hard";
/**
 * Strength profiles (owner request: first matches should be easy, CR-style FTUE).
 * Easy reacts slowly, often lets pushes through, never reads air and attacks with small pushes —
 * a new player knocks down towers. Hard reacts fast and always answers.
 */
export const BOT_LEVELS: Record<BotLevel, { reactionTicks: number; respondChance: number; airAware: boolean; pushSupply: number; supportMargin: number }> = {
  easy: { reactionTicks: 70, respondChance: 0.35, airAware: false, pushSupply: 6, supportMargin: 4 },
  normal: { reactionTicks: 30, respondChance: 1, airAware: true, pushSupply: 8, supportMargin: 2 },
  hard: { reactionTicks: 10, respondChance: 1, airAware: true, pushSupply: 7, supportMargin: 1 },
};

export class BotCommander {
  private nextDecisionTick = 0;
  private seq = 0;
  private rng: { s: number };
  private pushLane: 0 | 1 | null = null;

  private readonly level: (typeof BOT_LEVELS)[BotLevel];
  constructor(
    readonly slot: Slot,
    seed: number,
    private readonly reactionTicks = 30,
    level: BotLevel = "normal",
  ) {
    this.level = BOT_LEVELS[level];
    if (level !== "normal") this.reactionTicks = this.level.reactionTicks;
    this.rng = { s: seed ^ 0x5bd1e995 };
  }

  /** Mirror-invariant helpers: random lane picks and lateral jitter are made in the bot's own frame. */
  private ownLane(l: 0 | 1): 0 | 1 {
    return this.slot === 0 ? l : l === 0 ? 1 : 0;
  }
  private jitter(scale: number): number {
    return (this.rand() - 0.5) * scale * forwardSign(this.slot);
  }

  private rand(): number {
    this.rng.s = (this.rng.s + 0x6d2b79f5) | 0;
    let t = this.rng.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  private cmd(cardId: string, x: number, z: number, priv: PrivateView): DeployCardMsg | null {
    const fwd = [false, false];
    if (!checkPlacement(this.slot, cardId, x, z, fwd).ok) return null;
    if ((CARD_BALANCE[cardId]?.supply ?? 99) > priv.supply) return null;
    return { commandId: `bot-${this.slot}-${++this.seq}`, cardId, x, z };
  }

  /** Where a strike does something: the most valuable enemy group on their half, else a standing enemy outpost. */
  private strikeTarget(pub: PublicView): { x: number; z: number } | null {
    const foes = pub.entities.filter((e) => e.owner !== this.slot && this.isUnit(e.cardId) && this.ownDepth(e.z) < -ARENA.riverHalfDepth - 0.5);
    let best: { x: number; z: number; v: number } | null = null;
    for (const f of foes) {
      const v = foes.filter((o) => Math.hypot(o.x - f.x, o.z - f.z) <= 2.0).reduce((a, o) => a + (CARD_BALANCE[o.cardId]?.supply ?? 1) * (o.hp / o.maxHp), 0);
      if (!best || v > best.v) best = { x: f.x, z: f.z, v };
    }
    if (best) return best;
    const defs = structureDefs();
    const ops = pub.structures.filter((st) => st.owner !== this.slot && st.kind === "outpost" && st.hp > 0).sort((a, b) => a.hp - b.hp);
    for (const op of ops) {
      const d = defs.find((x) => x.id === op.id);
      if (d) return { x: d.x, z: d.z };
    }
    return null;
  }

  /** Own-frame helpers: depth > 0 is our half. */
  private toWorldZ(depth: number) {
    return -forwardSign(this.slot) * depth;
  }
  private ownDepth(z: number) {
    return -forwardSign(this.slot) * z;
  }

  private threats(pub: PublicView): Threat[] {
    const out: Threat[] = [];
    for (const lane of [0, 1] as const) {
      const enemies = pub.entities.filter((e) => e.owner !== this.slot && (lane === 0 ? e.x < 0 : e.x >= 0) && this.isUnit(e.cardId));
      // Only units that are on our half or about to cross matter for a response.
      // Only units actually crossing or across matter: a unit idling on its own bank is bait.
      const relevant = enemies.filter((e) => this.ownDepth(e.z) > -1.5);
      if (!relevant.length) continue;
      const byClass: Partial<Record<TargetClass, number>> = {};
      let value = 0;
      let lead = relevant[0]!;
      for (const e of relevant) {
        const cls = targetClassOf(getCard(e.cardId)!.unitClass);
        const v = (CARD_BALANCE[e.cardId]?.supply ?? 1) * Math.max(0.2, e.hp / e.maxHp);
        byClass[cls] = (byClass[cls] ?? 0) + v;
        value += v;
        if (this.ownDepth(e.z) > this.ownDepth(lead.z)) lead = e;
      }
      out.push({ lane, value, depth: this.ownDepth(lead.z), x: lead.x, byClass, lead: { x: lead.x, z: lead.z, cls: targetClassOf(getCard(lead.cardId)!.unitClass) } });
    }
    return out.sort((a, b) => b.value - a.value);
  }

  private isUnit(cardId: string) {
    const k = getCard(cardId)?.kind;
    return k === "ground" || k === "helicopter";
  }

  /** Damage-per-Supply of a card's weapon against a class (0 if it cannot target it). */
  private efficiency(cardId: string, cls: TargetClass) {
    const w = WEAPONS[cardId];
    if (!w) return 0;
    const dmg = w.damage[cls] ?? 0;
    return (dmg / w.intervalTicks) / (CARD_BALANCE[cardId]?.supply ?? 1);
  }

  private defendedBy(pub: PublicView, lane: 0 | 1, cls: TargetClass) {
    return pub.entities.filter((e) => e.owner === this.slot && (lane === 0 ? e.x < 0 : e.x >= 0) && this.ownDepth(e.z) > -2 && (WEAPONS[e.cardId]?.damage[cls] ?? 0) >= 40).length;
  }

  decide(pub: PublicView, priv: PrivateView): DeployCardMsg | null {
    if (pub.phase !== "regulation" && pub.phase !== "overtime") return null;
    if (pub.tick < this.nextDecisionTick) return null;
    this.nextDecisionTick = pub.tick + this.reactionTicks + Math.floor(this.rand() * 10);
    const hand = priv.hand;
    const laneX = (lane: 0 | 1) => ARENA.laneX[lane];

    // 0. Air: intercept an announced enemy strike (public warning marker) with Draken.
    if (this.level.airAware && hand.includes("draken")) {
      // Only while the warning still leaves time for a Draken to arrive, and only if none of ours covers it.
      const covered = (x: number, z: number) => pub.entities.some((o) => o.owner === this.slot && o.cardId === "draken" && Math.hypot(o.tx - x, o.tz - z) <= 2.5);
      const incoming = pub.entities.filter((e) => e.owner !== this.slot && SORTIES[e.cardId]?.role === "strike" && e.state === "warning" && e.stateEndTick - pub.tick >= 4 && !covered(e.tx, e.tz));
      for (const s of incoming) {
        const c = this.cmd("draken", s.tx, s.tz, priv);
        if (c) return c;
      }
      // …or an enemy gunship over our half.
      const heli = pub.entities.find((e) => e.owner !== this.slot && getCard(e.cardId)?.kind === "helicopter" && this.ownDepth(e.z) > 0);
      if (heli && !hand.includes("gepard")) {
        const c = this.cmd("draken", heli.x, heli.z, priv);
        if (c) return c;
      }
    }
    // Air: strike a valuable cluster of enemy ground units on their half with Viggen.
    if (hand.includes("viggen") && priv.supply >= 5) {
      const foes = pub.entities.filter((e) => e.owner !== this.slot && (getCard(e.cardId)?.kind === "ground" || getCard(e.cardId)?.kind === "emplacement") && this.ownDepth(e.z) < -ARENA.riverHalfDepth - 0.5);
      let best: { x: number; z: number; v: number } | null = null;
      for (const f of foes) {
        const v = foes.filter((o) => Math.hypot(o.x - f.x, o.z - f.z) <= 2.0).reduce((a, o) => a + (CARD_BALANCE[o.cardId]?.supply ?? 1) * (o.hp / o.maxHp), 0);
        if (!best || v > best.v) best = { x: f.x, z: f.z, v };
      }
      if (best && best.v >= 5) {
        const c = this.cmd("viggen", best.x, best.z, priv);
        if (c) return c;
      }
    }

    // 1. Respond to the biggest threat with the best counter we hold.
    for (const t of this.threats(pub)) {
      if (this.level.respondChance < 1 && this.rand() > this.level.respondChance) continue;
      // Answer the class carrying the most value in the push, not just whatever walks in front.
      const cls = (Object.entries(t.byClass) as [TargetClass, number][]).sort((a, b) => b[1] - a[1])[0]![0];
      if (this.defendedBy(pub, t.lane, cls) >= 2 && t.value < 6) continue;
      const options = hand
        .filter((c) => this.isUnit(c) || c === "bunker")
        .map((c) => ({ c, eff: this.efficiency(c, cls) }))
        .filter((o) => o.eff > 0.6)
        .sort((a, b) => b.eff - a.eff);
      // Mines ahead of a vehicle push.
      if ((cls === "armor" || cls === "light") && hand.includes("mines") && t.depth < 4 && this.rand() < 0.6) {
        const c = this.cmd("mines", laneX(t.lane) + this.jitter(0.6), this.toWorldZ(Math.max(ARENA.deploy.minAbsZ + 0.3, t.depth + 2.5)), priv);
        if (c) return c;
      }
      for (const o of options) {
        // Candidate points from ideal to fallback; deep threats (at the Outpost/HQ) get answered
        // beside them instead of being silently skipped (critic round 3).
        const ideal = t.depth + (o.c === "bunker" ? 2.5 : 3.2);
        const depths = [ideal, t.depth + 1.5, t.depth, t.depth - 1.5, 7.0, 5.5, 4.0].map((d) => Math.min(ARENA.deploy.maxAbsZ - 0.3, Math.max(ARENA.deploy.minAbsZ + 0.3, d)));
        // Mirror-invariant: decided in the bot's own frame (a unit exactly on the lane line used to
        // pick opposite world sides for the two seats — source of seat bias in the lab).
        const fs = forwardSign(this.slot);
        const side = ((t.x - laneX(t.lane)) * fs < 0 ? 1 : -1) * fs;
        const xs = [laneX(t.lane) + side * 0.8, laneX(t.lane) - side * 0.8, laneX(t.lane) + side * 2.2, laneX(t.lane) * 0.4];
        for (const d of depths)
          for (const x of xs) {
            const c = this.cmd(o.c, x, this.toWorldZ(d), priv);
            if (c) return c;
          }
      }
      // Defensive Covering Fire: shield our units already fighting this push on our half.
      if (hand.includes("coverfire")) {
        const mine = pub.entities.filter((e) => e.owner === this.slot && getCard(e.cardId)?.kind === "ground" && e.state === "engaging" && this.ownDepth(e.z) > ARENA.riverHalfDepth && (t.lane === 0 ? e.x < 0 : e.x >= 0));
        if (mine.length >= 1) {
          const c = this.cmd("coverfire", mine[0]!.x, mine[0]!.z, priv);
          if (c) return c;
        }
      }
      // Air threat with no AA in hand: hold Supply for it rather than spending elsewhere.
      if (cls === "air" && !hand.includes("gepard") && priv.supply < 8) return null;
    }

    // 2. Planned push: bank Supply, then anchor + support in the weaker enemy lane.
    const enemyPresence = [0, 1].map((l) => pub.entities.filter((e) => e.owner !== this.slot && (l === 0 ? e.x < 0 : e.x >= 0) && this.isUnit(e.cardId)).length);
    const ownPush = (lane: 0 | 1) => pub.entities.filter((e) => e.owner === this.slot && (lane === 0 ? e.x < 0 : e.x >= 0) && this.isUnit(e.cardId) && this.ownDepth(e.z) < 6);
    if (this.pushLane === null || ownPush(this.pushLane).length === 0) {
      if (priv.supply >= this.level.pushSupply || (priv.supply >= this.level.pushSupply - 1 && this.rand() < 0.3)) {
        this.pushLane = enemyPresence[0]! === enemyPresence[1]! ? this.ownLane(this.rand() < 0.5 ? 0 : 1) : enemyPresence[0]! < enemyPresence[1]! ? 0 : 1;
        const anchor = hand.find((c) => PUSH_ANCHORS.includes(c));
        if (anchor) {
          const c = this.cmd(anchor, laneX(this.pushLane) + this.jitter(1), this.toWorldZ(ARENA.deploy.minAbsZ + 3.5 + this.rand() * 2), priv);
          if (c) return c;
        }
      }
    } else {
      // Support the running push from behind; boost it when it is about to cross.
      const lane = this.pushLane;
      const group = ownPush(lane);
      const front = group.reduce((a, e) => Math.min(a, this.ownDepth(e.z)), 99);
      // Offensive Covering Fire: suppress the enemy units our push is fighting on their half.
      if (hand.includes("coverfire")) {
        const engagedFoes = pub.entities.filter((e) => e.owner !== this.slot && this.isUnit(e.cardId) && getCard(e.cardId)!.kind === "ground" && (lane === 0 ? e.x < 0 : e.x >= 0) && this.ownDepth(e.z) < -ARENA.riverHalfDepth && group.some((g) => Math.hypot(g.x - e.x, g.z - e.z) < 5));
        if (engagedFoes.length) {
          const f = engagedFoes[0]!;
          const c = this.cmd("coverfire", f.x, f.z, priv);
          if (c) return c;
        }
      }
      const sup = hand.find((c) => SUPPORT.includes(c));
      if (sup && priv.supply >= (CARD_BALANCE[sup]?.supply ?? 9) + this.level.supportMargin) {
        const c = this.cmd(sup, laneX(lane) + this.jitter(1), this.toWorldZ(Math.min(ARENA.deploy.maxAbsZ - 1, Math.max(ARENA.deploy.minAbsZ + 0.5, front + 1.5))), priv);
        if (c) return c;
      }
    }

    // 3. Supply capped: cycle the least useful card so the hand never jams.
    //    Strikes are never dumped on empty ground (owner 2026-12-05: Viggen bombed nothing outside a tower):
    //    they go at any enemy group, else at a standing enemy outpost, else they wait.
    if (priv.supply >= priv.supplyCap) {
      const order = ["coverfire", "mines", "rifle", "jeep", "bunker", "draken", "viggen", "barrage"];
      for (const c of order) {
        if (!hand.includes(c)) continue;
        if (SORTIES[c]?.role === "strike" || c === "barrage") {
          const t = this.strikeTarget(pub);
          const cmd = t && this.cmd(c, t.x, t.z, priv);
          if (cmd) return cmd;
          continue;
        }
        const card = getCard(c)!;
        const lane: 0 | 1 = this.ownLane(this.rand() < 0.5 ? 0 : 1);
        const z = card.placement === "enemyGround" ? -this.toWorldZ(6) : this.toWorldZ(7);
        const x = card.placement === "anyAir" || card.placement === "enemyGround" ? laneX(lane) : laneX(lane) + forwardSign(this.slot);
        const cmd = this.cmd(c, x, z, priv);
        if (cmd) return cmd;
      }
    }
    return null;
  }
}
