/**
 * Fixed-wing sortie state machine (TECH-4). Deterministic, tick-based, no flight physics:
 * aircraft follow an authored straight route; outcomes never depend on visuals.
 *
 * Per tick (called after unit combat, before damage is applied):
 *  1. warning → pass when the public warning ends.
 *  2. advance along the route.
 *  3. INTERCEPTIONS first (exact-tick ties favour interception, per brief).
 *  4. STRIKE RELEASES second; a strike already doomed by queued AA damage this tick is cancelled.
 *  5. cleanup at the end of the route.
 * Each sortie spends its single attack at most once (`attackSpent`).
 */
import { ARENA, BARRAGE, SORTIES, TOWER_CHIP_MULTIPLIER, TICK_RATE, forwardSign, type Slot, type TargetClass } from "@warline/content";
import { q } from "./combat.ts";
import type { Match } from "./match.ts";
import type { Entity, HitSource, TargetRef } from "./types.ts";

const DT = 1 / TICK_RATE;

export interface QueuedHit {
  ref: TargetRef;
  amount: number;
  src?: HitSource;
}

export function initSortie(m: Match, e: Entity, x: number, z: number): void {
  const def = SORTIES[e.cardId]!;
  const f = forwardSign(e.owner);
  const fromZ = -f * (ARENA.halfLength + 2);
  const toZ = f * (ARENA.halfLength + 2);
  e.state = "warning";
  e.target = { x, z };
  e.expiresTick = m.tick + def.warningTicks;
  x = q(x);
  z = q(z);
  e.target = { x, z };
  e.route = { fromX: x, fromZ, toX: x, toZ };
  e.x = x;
  e.z = fromZ;
  e.hp = def.hp;
  e.maxHp = def.hp;
  e.progress = 0;
  e.releaseAt = (z - fromZ) / (toZ - fromZ);
  e.attackSpent = false;
  e.heading = f > 0 ? 0 : Math.PI;
}

function routeLength(e: Entity) {
  const r = e.route!;
  return Math.hypot(r.toX - r.fromX, r.toZ - r.fromZ);
}

function place(e: Entity) {
  const r = e.route!;
  const p = Math.min(1, e.progress!);
  e.x = q(r.fromX + (r.toX - r.fromX) * p);
  e.z = q(r.fromZ + (r.toZ - r.fromZ) * p);
}

function classOf(e: Entity): TargetClass {
  return e.targetClass;
}

export function sortieTick(m: Match, hits: QueuedHit[]): void {
  const sorties = [...m.entities.values()].filter((e) => e.kind === "sortie" && e.hp > 0).sort((a, b) => a.id - b.id);
  const pendingOn = (id: number) => hits.reduce((a, h) => a + (h.ref.kind === "entity" && h.ref.id === id ? h.amount : 0), 0);

  // 1–2. Phase changes and movement.
  for (const e of sorties) {
    const def = SORTIES[e.cardId]!;
    if (e.state === "warning") {
      if (m.tick < e.expiresTick!) continue;
      e.state = "pass";
      e.expiresTick = null;
    }
    if (def.role === "intercept" && e.state === "pass" && e.progress! >= e.releaseAt! && !e.attackSpent) continue; // holding
    e.progress = Math.min(1, e.progress! + (def.speed * DT) / routeLength(e));
    if (def.role === "intercept" && !e.attackSpent && e.progress! >= e.releaseAt!) {
      e.progress = e.releaseAt!;
      e.expiresTick = m.tick + (def.holdTicks ?? 0); // bounded window starts on the arrival tick
    }
    place(e);
    e.heading = Math.atan2(e.route!.toX - e.route!.fromX, e.route!.toZ - e.route!.fromZ);
  }

  // 3. Interceptions (before releases). Targets are chosen from the pre-interception state for
  // every interceptor first, then applied together: two mirrored fighters trade (both die) instead
  // of the lower entity id (= command arrival order) winning.
  const doomed = (e: Entity) => e.hp <= 0 || e.hp - pendingOn(e.id) <= 0;
  const picks: { e: Entity; t: Entity | null }[] = [];
  for (const e of sorties) {
    const def = SORTIES[e.cardId]!;
    if (def.role !== "intercept" || e.state !== "pass" || e.attackSpent || e.progress! < e.releaseAt!) continue;
    if (doomed(e)) {
      // Shot down by AA this very tick: interception (by AA) wins the tie; this attack never happens.
      e.attackSpent = true;
      e.state = "exit";
      continue;
    }
    const pt = e.target!;
    const f = forwardSign(e.owner);
    let best: { t: Entity; rank: number; d: number } | null = null;
    for (const t of m.entities.values()) {
      if (t.owner === e.owner || t.hp <= 0 || classOf(t) !== "air") continue;
      const inFlight = t.kind === "sortie" ? t.state === "pass" : t.kind === "helicopter";
      if (!inFlight) continue;
      const d = Math.hypot(t.x - pt.x, t.z - pt.z);
      if (d > def.radius) continue;
      // Stable priority: un-released strikes first, then other sorties, then helicopters.
      const rank = t.kind === "sortie" ? (SORTIES[t.cardId]!.role === "strike" && !t.attackSpent ? 0 : 1) : 2;
      const better =
        !best ||
        rank < best.rank ||
        (rank === best.rank && (d < best.d || (d === best.d && (t.x * f < best.t.x * f || (t.x * f === best.t.x * f && t.z * f < best.t.z * f)))));
      if (better) best = { t, rank, d };
    }
    picks.push({ e, t: best?.t ?? null });
  }
  const claimed = new Set<number>();
  for (const { e, t } of picks) {
    const def = SORTIES[e.cardId]!;
    if (t && !claimed.has(t.id)) {
      claimed.add(t.id);
      e.attackSpent = true;
      e.shotTick = m.tick;
      e.aimX = t.x;
      e.aimZ = t.z;
      const beforeRelease = !(t.kind === "sortie" && t.attackSpent && !picks.some((p) => p.e === t));
      if (t.kind === "sortie") {
        // A sortie hit before release is cancelled (destroyed); after release the hit already happened.
        t.attackSpent = true;
        t.hp = 0;
      } else {
        // Hard counter: an exposed helicopter in the window is destroyed outright (shields don't apply).
        void def;
        t.hp = 0;
      }
      m.events.push({ id: `icpt:${e.id}`, type: "intercepted", entityId: e.id, owner: e.owner, by: e.id, targetId: t.id, targetCard: t.cardId, beforeRelease, x: t.x, z: t.z, tick: m.tick });
      e.expiresTick = null;
      e.state = "exit";
    } else if (!t && e.expiresTick !== null && (m.tick >= e.expiresTick || !enemyAirExists(m, e.owner))) {
      // No air target: gun run on the marked ground instead (owner request: Draken is never dead weight).
      e.attackSpent = true;
      e.expiresTick = null;
      e.state = "exit";
      const pt = e.target!;
      const st = def.strafe;
      let n = 0;
      if (st) {
        for (const g of [...m.entities.values()].sort((a, b) => a.id - b.id)) {
          if (g.owner === e.owner || g.hp <= 0 || g.kind !== "ground") continue;
          if (Math.hypot(g.x - pt.x, g.z - pt.z) > st.radius + g.radius) continue;
          const dmg = st.damage[classOf(g) as "infantry" | "light" | "armor"] ?? 0;
          if (dmg > 0) {
            hits.push({ ref: { kind: "entity", id: g.id }, amount: dmg, src: { owner: e.owner, cardId: e.cardId } });
            n++;
          }
        }
        e.shotTick = m.tick;
        e.aimX = pt.x;
        e.aimZ = pt.z;
        m.events.push({ id: `rel:${e.id}`, type: "sortie_release", entityId: e.id, owner: e.owner, cardId: e.cardId, x: pt.x, z: pt.z, targets: n, tick: m.tick });
      }
      if (n === 0) m.events.push({ id: `miss:${e.id}`, type: "sortie_missed", entityId: e.id, owner: e.owner, cardId: e.cardId, reason: "no_target", tick: m.tick });
    }
  }

  // 4. Strike releases.
  for (const e of sorties) {
    const def = SORTIES[e.cardId]!;
    if (def.role !== "strike" || e.attackSpent || e.state !== "pass" || e.progress! < e.releaseAt!) continue;
    e.attackSpent = true;
    e.state = "exit";
    if (e.hp <= 0 || e.hp - pendingOn(e.id) <= 0) {
      // Shot down this very tick by AA: interception wins the tie, nothing is released.
      m.events.push({ id: `miss:${e.id}`, type: "sortie_missed", entityId: e.id, owner: e.owner, cardId: e.cardId, reason: "cancelled", tick: m.tick });
      continue;
    }
    const pt = e.target!;
    let n = 0;
    for (const t of [...m.entities.values()].sort((a, b) => a.id - b.id)) {
      if (t.owner === e.owner || t.hp <= 0) continue;
      if (t.kind !== "ground" && t.kind !== "emplacement") continue; // ground targets only
      if (Math.hypot(t.x - pt.x, t.z - pt.z) > def.radius + t.radius) continue;
      const dmg = def.damage![classOf(t) as "infantry" | "light" | "armor" | "structure"] ?? 0;
      if (dmg > 0) {
        hits.push({ ref: { kind: "entity", id: t.id }, amount: dmg, src: { owner: e.owner, cardId: e.cardId } });
        n++;
      }
    }
    for (const s of m.structures) {
      // Towers (Outposts and HQ) take reduced "chip" damage (owner decision).
      if (s.owner === e.owner || s.hp <= 0) continue;
      const dx = Math.max(0, Math.abs(pt.x - s.x) - s.halfSize);
      const dz = Math.max(0, Math.abs(pt.z - s.z) - s.halfSize);
      if (Math.hypot(dx, dz) > def.radius) continue;
      hits.push({ ref: { kind: "structure", id: s.id }, amount: (def.damage!.structure ?? 0) * TOWER_CHIP_MULTIPLIER, src: { owner: e.owner, cardId: e.cardId } });
      n++;
    }
    e.shotTick = m.tick;
    e.aimX = pt.x;
    e.aimZ = pt.z;
    m.events.push({ id: `rel:${e.id}`, type: "sortie_release", entityId: e.id, owner: e.owner, cardId: e.cardId, x: pt.x, z: pt.z, targets: n, tick: m.tick });
    if (n === 0) m.events.push({ id: `miss:${e.id}`, type: "sortie_missed", entityId: e.id, owner: e.owner, cardId: e.cardId, reason: "no_target", tick: m.tick });
  }
}

/** Any enemy air (helicopter, or a sortie still warning/in flight) that could still enter the window. */
function enemyAirExists(m: Match, owner: Slot): boolean {
  for (const t of m.entities.values()) {
    if (t.owner === owner || t.hp <= 0) continue;
    if (t.kind === "helicopter") return true;
    if (t.kind === "sortie" && !t.attackSpent && (t.state === "warning" || t.state === "pass")) return true;
  }
  return false;
}

/** Artillery Barrage: public warning, then BARRAGE.impacts impacts over the marked area. */
export function barrageTick(m: Match, hits: QueuedHit[]): void {
  for (const e of [...m.entities.values()].sort((a, b) => a.id - b.id)) {
    if (e.kind !== "effect" || e.cardId !== "barrage" || e.hp <= 0) continue;
    const since = m.tick - e.spawnTick - BARRAGE.warningTicks;
    if (since < 0) continue;
    e.state = "active";
    if (since % BARRAGE.impactEveryTicks !== 0) continue;
    const index = since / BARRAGE.impactEveryTicks;
    if (index >= BARRAGE.impacts) continue;
    const pt = e.target ?? { x: e.x, z: e.z };
    const r = e.radius;
    let n = 0;
    for (const t of [...m.entities.values()].sort((a, b) => a.id - b.id)) {
      if (t.owner === e.owner || t.hp <= 0) continue;
      if (t.kind !== "ground" && t.kind !== "emplacement") continue;
      if (Math.hypot(t.x - pt.x, t.z - pt.z) > r + t.radius) continue;
      const dmg = BARRAGE.damage[classOf(t) as "infantry" | "light" | "armor" | "structure"] ?? 0;
      if (dmg > 0) {
        hits.push({ ref: { kind: "entity", id: t.id }, amount: dmg, src: { owner: e.owner, cardId: e.cardId } });
        n++;
      }
    }
    for (const s of m.structures) {
      if (s.owner === e.owner || s.hp <= 0) continue; // towers incl. HQ take chip damage
      const dx = Math.max(0, Math.abs(pt.x - s.x) - s.halfSize);
      const dz = Math.max(0, Math.abs(pt.z - s.z) - s.halfSize);
      if (Math.hypot(dx, dz) > r) continue;
      hits.push({ ref: { kind: "structure", id: s.id }, amount: BARRAGE.damage.structure * TOWER_CHIP_MULTIPLIER, src: { owner: e.owner, cardId: e.cardId } });
      n++;
    }
    m.events.push({ id: `imp:${e.id}:${index}`, type: "barrage_impact", entityId: e.id, owner: e.owner, x: pt.x, z: pt.z, index, targets: n, tick: m.tick });
  }
}

/** Sorties that finished their route are cleaned up by the caller. */
export function sortieDone(e: Entity): boolean {
  return e.kind === "sortie" && e.state === "exit" && (e.progress ?? 0) >= 1;
}

export type { Slot };
