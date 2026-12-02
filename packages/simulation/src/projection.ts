import { MATCH_RULES, type Slot } from "@warline/content";
import { regenInterval, type Match } from "./match.ts";
import type { EntityState, MatchResult, Phase } from "./types.ts";

/** Everything both players may see. Never includes hands, deck order or exact Supply. */
export interface PublicView {
  tick: number;
  phase: Phase;
  phaseRemainingTicks: number;
  players: { slot: Slot; outpostsDestroyed: number; ready: boolean }[];
  entities: PublicEntity[];
  structures: { id: string; owner: Slot; kind: string; hp: number; maxHp: number; shotTick: number; aimX: number; aimZ: number }[];
  result: MatchResult | null;
}

export interface PublicEntity {
  id: number;
  owner: Slot;
  cardId: string;
  x: number;
  z: number;
  heading: number;
  hp: number;
  maxHp: number;
  state: EntityState;
  /** Sortie target / effect centre (public telegraph). */
  tx: number;
  tz: number;
  /** Tick at which the current timed state ends (0 if none). */
  stateEndTick: number;
  /** Last shot (presentation): tick and aim point. */
  shotTick: number;
  aimX: number;
  aimZ: number;
}

/** Owner-only view. */
export interface PrivateView {
  slot: Slot;
  hand: string[];
  next: string;
  supply: number;
  supplyCap: number;
  regenProgress: number;
  regenInterval: number;
  tick: number;
}

export function publicView(m: Match): PublicView {
  return {
    tick: m.tick,
    phase: m.phase,
    phaseRemainingTicks: m.phase === "countdown" || m.phase === "regulation" || m.phase === "overtime" ? Math.max(0, m.phaseEndTick - m.tick) : 0,
    players: m.players.map((p) => ({ slot: p.slot, outpostsDestroyed: p.outpostsDestroyed, ready: p.ready })),
    entities: [...m.entities.values()].map((e) => ({
      id: e.id,
      owner: e.owner,
      cardId: e.cardId,
      x: e.x,
      z: e.z,
      heading: e.heading,
      hp: e.hp,
      maxHp: e.maxHp,
      state: e.state,
      tx: e.target?.x ?? e.x,
      tz: e.target?.z ?? e.z,
      stateEndTick: e.expiresTick ?? 0,
      shotTick: e.shotTick,
      aimX: e.aimX,
      aimZ: e.aimZ,
    })),
    structures: m.structures.map((s) => ({ id: s.id, owner: s.owner, kind: s.kind, hp: s.hp, maxHp: s.maxHp, shotTick: s.shotTick, aimX: s.aimX, aimZ: s.aimZ })),
    result: m.result,
  };
}

export function privateView(m: Match, slot: Slot): PrivateView {
  const p = m.players[slot];
  return {
    slot,
    hand: p.hand.slice(),
    next: p.queue[0]!,
    supply: p.supply,
    supplyCap: MATCH_RULES.supplyCap,
    regenProgress: p.regenProgress,
    regenInterval: regenInterval(m),
    tick: m.tick,
  };
}
