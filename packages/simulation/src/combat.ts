/**
 * TECH-2 combat & movement. Deterministic: fixed iteration order (entity id ascending,
 * structures in definition order), simultaneous damage resolution, explicit target masks.
 * No render time, no randomness.
 */
import {
  AGGRO_EXTRA,
  ARENA,
  COVERING_FIRE,
  MINES,
  TARGET_HYSTERESIS,
  TICK_RATE,
  forwardSign,
  type Slot,
  type TargetClass,
  type Weapon,
} from "@warline/content";
import type { Match } from "./match.ts";
import type { Combatant, Entity, Structure, TargetRef } from "./types.ts";

const DT = 1 / TICK_RATE;

interface Resolved {
  ref: TargetRef;
  x: number;
  z: number;
  /** Distance from attacker centre to the target's edge. */
  dist: number;
  cls: TargetClass;
}

function isMobile(e: Entity) {
  return e.kind === "ground" || e.kind === "helicopter";
}

/** Can this thing be shot at all (by anyone)? Sorties are interception-only (TECH-4); mines/effects are not targets. */
function isTargetableEntity(e: Entity) {
  return e.hp > 0 && (e.kind === "ground" || e.kind === "helicopter" || e.kind === "emplacement");
}

function edgeDistance(ax: number, az: number, t: { x: number; z: number }, r: number) {
  return Math.max(0, Math.hypot(t.x - ax, t.z - az) - r);
}

function structureEdgeDistance(ax: number, az: number, s: Structure) {
  const dx = Math.max(0, Math.abs(ax - s.x) - s.halfSize);
  const dz = Math.max(0, Math.abs(az - s.z) - s.halfSize);
  return Math.hypot(dx, dz);
}

function resolve(m: Match, ref: TargetRef, ax: number, az: number): Resolved | null {
  if (ref.kind === "entity") {
    const e = m.entities.get(ref.id);
    if (!e || !isTargetableEntity(e)) return null;
    return { ref, x: e.x, z: e.z, dist: edgeDistance(ax, az, e, e.radius), cls: e.targetClass };
  }
  const s = m.structures.find((x) => x.id === ref.id);
  if (!s || s.hp <= 0) return null;
  return { ref, x: s.x, z: s.z, dist: structureEdgeDistance(ax, az, s), cls: "structure" };
}

/**
 * Nearest eligible enemy within `reach`; ties broken by units before structures, then by id.
 * A ground unit on its own side of the river ignores ground targets across the water unless it
 * can actually shoot them (prevents walking into the river).
 */
function selectTarget(m: Match, owner: Slot, weapon: Weapon, ax: number, az: number, reach: number, excludeStructures = false): Resolved | null {
  let best: Resolved | null = null;
  const better = (c: Resolved) => {
    if (!best) return true;
    if (c.dist !== best.dist) return c.dist < best.dist;
    if (c.ref.kind !== best.ref.kind) return c.ref.kind === "entity";
    return String(c.ref.id) < String(best.ref.id);
  };
  for (const e of m.entities.values()) {
    if (e.owner === owner || !isTargetableEntity(e)) continue;
    if (!(weapon.damage[e.targetClass]! > 0)) continue;
    const d = edgeDistance(ax, az, e, e.radius);
    if (d > reach) continue;
    const c: Resolved = { ref: { kind: "entity", id: e.id }, x: e.x, z: e.z, dist: d, cls: e.targetClass };
    if (better(c)) best = c;
  }
  if (!excludeStructures && weapon.damage.structure! > 0) {
    for (const s of m.structures) {
      if (s.owner === owner || s.hp <= 0) continue;
      const d = structureEdgeDistance(ax, az, s);
      if (d > reach) continue;
      const c: Resolved = { ref: { kind: "structure", id: s.id }, x: s.x, z: s.z, dist: d, cls: "structure" };
      if (better(c)) best = c;
    }
  }
  return best;
}

/** Keep the current target while valid and within range × hysteresis; otherwise reacquire. */
function acquire(m: Match, c: Combatant, owner: Slot, ax: number, az: number, reach: number): Resolved | null {
  const w = c.weapon!;
  if (c.aim) {
    const r = resolve(m, c.aim, ax, az);
    if (r && w.damage[r.cls]! > 0 && r.dist <= Math.max(reach, w.range * TARGET_HYSTERESIS)) return r;
    c.aim = null;
  }
  const r = selectTarget(m, owner, w, ax, az, reach);
  c.aim = r ? r.ref : null;
  return r;
}

function sameRiverSide(az: number, tz: number) {
  return Math.sign(az) === Math.sign(tz) || Math.abs(az) <= ARENA.bridgeApproachZ;
}

/** Lane path for a ground/air unit from its current position. */
export function laneWaypoints(m: Match, e: Entity): { x: number; z: number }[] {
  const f = forwardSign(e.owner);
  const laneX = ARENA.laneX[e.lane];
  const enemy = e.owner === 0 ? 1 : 0;
  const outpost = m.structures.find((s) => s.owner === enemy && s.kind === "outpost" && s.lane === e.lane)!;
  const hqApproach = { x: laneX * 0.35, z: f * (ARENA.hq.z - ARENA.hq.halfSize - 1.1) };
  const target = outpost.hp > 0 ? { x: laneX, z: f * (ARENA.outpost.z - ARENA.outpost.halfSize - (e.kind === "helicopter" ? 2.4 : 1.4)) } : hqApproach;
  if (e.kind === "helicopter") return [target];
  const pts: { x: number; z: number }[] = [];
  if (e.z * f < -ARENA.bridgeApproachZ) pts.push({ x: laneX, z: -f * ARENA.bridgeApproachZ }, { x: laneX, z: f * ARENA.bridgeApproachZ });
  else if (Math.abs(e.z) <= ARENA.bridgeApproachZ) pts.push({ x: laneX, z: f * ARENA.bridgeApproachZ });
  pts.push(target);
  return pts;
}

function moveToward(e: Entity, tx: number, tz: number, budget: number): number {
  const dx = tx - e.x;
  const dz = tz - e.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-9) {
    e.x = tx;
    e.z = tz;
    return budget;
  }
  e.heading = Math.atan2(dx, dz);
  if (d <= budget) {
    e.x = tx;
    e.z = tz;
    return budget - d;
  }
  e.x += (dx / d) * budget;
  e.z += (dz / d) * budget;
  return 0;
}

interface Hit {
  ref: TargetRef;
  amount: number;
}

/** One combat/movement tick for all mobile units, emplacements, structures and mines. */
export function combatTick(m: Match): { hits: Hit[] } {
  const hits: Hit[] = [];
  const ordered = [...m.entities.values()].sort((a, b) => a.id - b.id);

  // Covering Fire: bounded speed assist for friendly ground units inside an active area (no stacking).
  const boosted = new Set<number>();
  for (const fx of ordered) {
    if (fx.kind !== "effect" || fx.cardId !== "coverfire") continue;
    for (const u of ordered) {
      if (u.owner !== fx.owner || u.kind !== "ground") continue;
      if (Math.hypot(u.x - fx.x, u.z - fx.z) <= (fx.radius || 2.2)) boosted.add(u.id);
    }
  }

  // Targeting + movement.
  for (const e of ordered) {
    if (!isMobile(e) || e.hp <= 0) continue;
    const w = e.weapon;
    let engaged = false;
    if (w) {
      const t = acquire(m, e, e.owner, e.x, e.z, w.range + AGGRO_EXTRA);
      if (t && (e.kind === "helicopter" || sameRiverSide(e.z, t.z))) {
        if (t.dist <= w.range) {
          engaged = true;
          e.heading = Math.atan2(t.x - e.x, t.z - e.z);
        } else {
          // Close distance toward the target (bounded aggro radius), never into the river.
          const speed = e.speed * (boosted.has(e.id) ? COVERING_FIRE.speedMultiplier : 1);
          moveToward(e, t.x, t.z, speed * DT);
          engaged = true;
        }
      } else if (t) {
        e.aim = null;
      }
    }
    if (!engaged) {
      if (e.waypoints.length === 0) e.waypoints = laneWaypoints(m, e);
      let budget = e.speed * (boosted.has(e.id) ? COVERING_FIRE.speedMultiplier : 1) * DT;
      for (let guard = 0; budget > 0 && e.waypoints.length > 0 && guard < 8; guard++) {
        const wp = e.waypoints[0]!;
        budget = moveToward(e, wp.x, wp.z, budget);
        if (e.x === wp.x && e.z === wp.z) e.waypoints.shift();
        else break;
      }
    }
    e.state = engaged ? "engaging" : e.waypoints.length ? "moving" : "holding";
  }

  separate(m, ordered);

  // Attacks (units + emplacements), then structures. Damage is queued and applied simultaneously.
  const fire = (c: Combatant, owner: Slot, ax: number, az: number, reach: number) => {
    if (!c.weapon) return;
    if (c.cooldown > 0) c.cooldown--;
    const t = acquire(m, c, owner, ax, az, reach);
    if (!t || t.dist > c.weapon.range || c.cooldown > 0) return;
    hits.push({ ref: t.ref, amount: c.weapon.damage[t.cls]! });
    c.cooldown = c.weapon.intervalTicks;
    c.shotTick = m.tick;
    c.aimX = t.x;
    c.aimZ = t.z;
  };
  for (const e of ordered) {
    if (e.hp <= 0 || !e.weapon) continue;
    if (e.kind === "emplacement") fire(e, e.owner, e.x, e.z, e.weapon.range);
    else if (isMobile(e)) fire(e, e.owner, e.x, e.z, e.weapon.range);
  }
  for (const s of m.structures) {
    if (s.hp <= 0 || !s.weapon) continue;
    fire(s, s.owner, s.x, s.z, s.weapon.range);
  }

  // Mines: one bounded vehicle-only damage event, then consumed.
  for (const mine of ordered) {
    if (mine.kind !== "mine" || mine.hp <= 0) continue;
    let victim: Entity | null = null;
    let bd = Infinity;
    for (const v of ordered) {
      if (v.owner === mine.owner || v.kind !== "ground" || v.hp <= 0) continue;
      if (v.targetClass !== "light" && v.targetClass !== "armor") continue;
      const d = Math.hypot(v.x - mine.x, v.z - mine.z);
      if (d <= MINES.triggerRadius && (d < bd || (d === bd && victim && v.id < victim.id))) {
        victim = v;
        bd = d;
      }
    }
    if (victim) {
      hits.push({ ref: { kind: "entity", id: victim.id }, amount: MINES.damage });
      mine.hp = 0;
      m.events.push({ id: `mine:${mine.id}`, type: "mine_triggered", entityId: mine.id, victimId: victim.id, x: mine.x, z: mine.z, tick: m.tick });
    }
  }

  return { hits };
}

/** Pairwise separation (deterministic order), structure footprints and river/bridge constraint. */
function separate(m: Match, ordered: Entity[]) {
  const movers = ordered.filter((e) => isMobile(e) && e.hp > 0);
  const statics = ordered.filter((e) => e.kind === "emplacement" && e.hp > 0);
  for (let i = 0; i < movers.length; i++) {
    const a = movers[i]!;
    const aAir = a.kind === "helicopter";
    for (let j = i + 1; j < movers.length; j++) {
      const b = movers[j]!;
      if (aAir !== (b.kind === "helicopter")) continue; // ground and air layers don't collide
      let dx = b.x - a.x;
      let dz = b.z - a.z;
      let d = Math.hypot(dx, dz);
      const min = a.radius + b.radius;
      if (d >= min) continue;
      if (d < 1e-6) {
        // Exact overlap: deterministic split along the lane axis, mirror-invariant per owner.
        dx = (a.owner === 0 ? 1 : -1) * 1e-3;
        dz = 0;
        d = 1e-3;
      }
      const push = (min - d) / 2;
      const nx = dx / d;
      const nz = dz / d;
      a.x -= nx * push;
      a.z -= nz * push;
      b.x += nx * push;
      b.z += nz * push;
    }
    for (const s of statics) {
      if (aAir) continue;
      pushOut(a, s.x, s.z, a.radius + s.radius);
    }
  }
  for (const a of movers) {
    if (a.kind === "helicopter") continue;
    for (const s of m.structures) {
      if (s.hp <= 0) continue;
      const lim = s.halfSize + a.radius * 0.8;
      const dx = a.x - s.x;
      const dz = a.z - s.z;
      if (Math.abs(dx) < lim && Math.abs(dz) < lim) {
        if (Math.abs(dx) / lim > Math.abs(dz) / lim) a.x = s.x + Math.sign(dx || 1) * lim;
        else a.z = s.z + Math.sign(dz || (a.owner === 0 ? -1 : 1)) * lim;
      }
    }
    // River: ground units may only be in the river band on a bridge.
    if (Math.abs(a.z) < ARENA.riverHalfDepth + a.radius) {
      const laneX = ARENA.laneX[a.x < 0 ? 0 : 1];
      const half = ARENA.bridgeHalfWidth - a.radius * 0.5;
      a.x = Math.min(laneX + half, Math.max(laneX - half, a.x));
    }
    a.x = Math.max(-ARENA.halfWidth + a.radius, Math.min(ARENA.halfWidth - a.radius, a.x));
    a.z = Math.max(-ARENA.halfLength + a.radius, Math.min(ARENA.halfLength - a.radius, a.z));
  }
}

function pushOut(a: Entity, x: number, z: number, min: number) {
  const dx = a.x - x;
  const dz = a.z - z;
  const d = Math.hypot(dx, dz);
  if (d >= min) return;
  if (d < 1e-6) {
    a.x += min;
    return;
  }
  a.x = x + (dx / d) * min;
  a.z = z + (dz / d) * min;
}
