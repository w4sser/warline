/**
 * TECH-2 combat & movement.
 *
 * Determinism & fairness rules (critic round 2):
 * - Two-phase updates: every unit decides from the same start-of-tick snapshot; moves and
 *   separation displacements are applied simultaneously afterwards.
 * - Positions and displacements are quantized to a dyadic grid (2^-20 m) with sign-symmetric
 *   rounding, so float sums are exact and independent of entity id / command arrival order.
 * - Tie-breaks are mirror-invariant (expressed in the attacker's own frame), never "lower id first"
 *   unless two candidates are physically identical.
 * - Targeting is role-based: a weapon prefers the target classes it is best against (derived from
 *   its own damage table; structures last), first among targets already in range.
 */
import {
  AGGRO_EXTRA,
  BUILDING_TARGETERS,
  MG_TEAM,
  NAVAL,
  TRANSPORT,
  AMPHIBIOUS,
  NAVAL_MISSILE,
  UNIT_DAMAGE_SCALE,
  WEAPONS,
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
import type { Combatant, Entity, HitSource, Structure, TargetRef } from "./types.ts";

const DT = 1 / TICK_RATE;
const GRID = 1 << 20;

/** Sign-symmetric quantization to a dyadic grid: q(-v) === -q(v), sums of grid values are exact. */
export function q(v: number): number {
  const a = Math.round(Math.abs(v) * GRID) / GRID;
  return v < 0 ? -a : a;
}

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

/**
 * Mines/effects are never targets. Sorties are targetable only while in flight and only by units
 * (dedicated AA); defensive structures never engage fixed-wing sorties (brief).
 */
function isTargetableEntity(e: Entity, byStructure = false) {
  if (e.hp <= 0) return false;
  if (e.kind === "sortie") return !byStructure && e.state === "pass";
  return e.kind === "ground" || e.kind === "helicopter" || e.kind === "emplacement";
}

function edgeDistance(ax: number, az: number, t: { x: number; z: number }, r: number) {
  return Math.max(0, Math.hypot(t.x - ax, t.z - az) - r);
}

function structureEdgeDistance(ax: number, az: number, s: Structure) {
  const dx = Math.max(0, Math.abs(ax - s.x) - s.halfSize);
  const dz = Math.max(0, Math.abs(az - s.z) - s.halfSize);
  return Math.hypot(dx, dz);
}

/** Preference rank of a target class for a weapon: best damage first, structures always last. */
function classRank(w: Weapon, cls: TargetClass): number {
  if (cls === "structure") return 10;
  const mine = w.damage[cls] ?? 0;
  let rank = 0;
  for (const [c, d] of Object.entries(w.damage)) if (c !== "structure" && (d ?? 0) > mine) rank++;
  return rank;
}

function resolve(m: Match, ref: TargetRef, ax: number, az: number, byStructure = false): Resolved | null {
  if (ref.kind === "entity") {
    const e = m.entities.get(ref.id);
    if (!e || !isTargetableEntity(e, byStructure)) return null;
    return { ref, x: e.x, z: e.z, dist: edgeDistance(ax, az, e, e.radius), cls: e.targetClass };
  }
  const s = m.structures.find((x) => x.id === ref.id);
  if (!s || s.hp <= 0) return null;
  return { ref, x: s.x, z: s.z, dist: structureEdgeDistance(ax, az, s), cls: "structure" };
}

/** Mirror-invariant ordering: (in-range first) → class rank → distance → lateral/depth in owner frame → id. */
function better(w: Weapon, owner: Slot, c: Resolved, best: Resolved | null): boolean {
  if (!best) return true;
  const cIn = c.dist <= w.range;
  const bIn = best.dist <= w.range;
  if (cIn !== bIn) return cIn;
  const rc = classRank(w, c.cls);
  const rb = classRank(w, best.cls);
  if (rc !== rb) return rc < rb;
  if (c.dist !== best.dist) return c.dist < best.dist;
  const f = forwardSign(owner);
  if (c.x * f !== best.x * f) return c.x * f < best.x * f;
  if (c.z * f !== best.z * f) return c.z * f < best.z * f;
  if (c.ref.kind !== best.ref.kind) return c.ref.kind === "entity";
  return c.ref.kind === "entity" && best.ref.kind === "entity" ? c.ref.id < best.ref.id : String(c.ref.id) < String(best.ref.id);
}

function selectTarget(m: Match, owner: Slot, w: Weapon, ax: number, az: number, reach: number, byStructure = false, buildingsOnly = false): Resolved | null {
  let best: Resolved | null = null;
  for (const e of m.entities.values()) {
    if (e.owner === owner || !isTargetableEntity(e, byStructure)) continue;
    if (buildingsOnly && e.kind !== "emplacement") continue;
    if (!((w.damage[e.targetClass] ?? 0) > 0)) continue;
    const d = edgeDistance(ax, az, e, e.radius);
    if (d > reach) continue;
    const c: Resolved = { ref: { kind: "entity", id: e.id }, x: e.x, z: e.z, dist: d, cls: e.targetClass };
    if (better(w, owner, c, best)) best = c;
  }
  if ((w.damage.structure ?? 0) > 0) {
    for (const s of m.structures) {
      if (s.owner === owner || s.hp <= 0) continue;
      const d = structureEdgeDistance(ax, az, s);
      if (d > reach) continue;
      const c: Resolved = { ref: { kind: "structure", id: s.id }, x: s.x, z: s.z, dist: d, cls: "structure" };
      if (better(w, owner, c, best)) best = c;
    }
  }
  return best;
}

/**
 * Keep the current target while valid (in range, or within range × hysteresis while still
 * closing) and no strictly preferred class is available in range; otherwise reacquire.
 */
function isBuildingTargeter(c: Combatant) {
  const id = (c as unknown as { cardId?: unknown }).cardId;
  return typeof id === "string" && BUILDING_TARGETERS.has(id) && typeof (c as unknown as { id: unknown }).id === "number";
}

function acquire(m: Match, c: Combatant, owner: Slot, ax: number, az: number, reach: number, canMove: boolean): Resolved | null {
  const w = c.weapon!;
  const bOnly = isBuildingTargeter(c);
  const fresh = selectTarget(m, owner, w, ax, az, reach, false, bOnly);
  if (c.aim) {
    const cur0 = resolve(m, c.aim, ax, az);
    const cur = cur0 && bOnly && cur0.ref.kind === "entity" && m.entities.get(cur0.ref.id)?.kind !== "emplacement" ? null : cur0;
    const keepDist = canMove ? Math.max(reach, w.range * TARGET_HYSTERESIS) : w.range;
    if (cur && (w.damage[cur.cls] ?? 0) > 0 && cur.dist <= keepDist) {
      const freshPreferred = fresh && fresh.dist <= w.range && (cur.dist > w.range || classRank(w, fresh.cls) < classRank(w, cur.cls));
      if (!freshPreferred) return cur;
    }
  }
  c.aim = fresh ? fresh.ref : null;
  return fresh;
}

function sameRiverSide(az: number, tz: number) {
  return Math.sign(az) === Math.sign(tz) || Math.abs(az) <= ARENA.bridgeApproachZ;
}

/** Lane path from the unit's current position, stepping around its own structures when deployed behind them. */
export function laneWaypoints(m: Match, e: Entity): { x: number; z: number }[] {
  const f = forwardSign(e.owner);
  const laneX = ARENA.laneX[e.lane];
  const enemy = e.owner === 0 ? 1 : 0;
  const outpost = m.structures.find((s) => s.owner === enemy && s.kind === "outpost" && s.lane === e.lane)!;
  const hqApproach = { x: laneX * 0.35, z: f * (ARENA.hq.z - ARENA.hq.halfSize - 1.1) };
  const target = outpost.hp > 0 ? { x: laneX, z: f * (ARENA.outpost.z - ARENA.outpost.halfSize - (e.kind === "helicopter" ? 2.4 : 1.4)) } : hqApproach;
  if (e.kind === "helicopter") return [target];
  const pts: { x: number; z: number }[] = [];
  let cx = e.x;
  let cz = e.z;
  // Own structures that block the straight path toward the river (deepest first).
  const own = m.structures.filter((s) => s.owner === e.owner).sort((a, b) => b.z * -f - a.z * -f);
  for (const s of own) {
    const unitDepth = -cz * f;
    const sDepth = -s.z * f;
    const clear = s.halfSize + e.radius + 0.35;
    if (unitDepth <= sDepth - s.halfSize || Math.abs(cx - s.x) >= clear) continue;
    // Pass on the side the unit is already on (owner 2026-12-05: a tank on the outer side was routed
    // through its own Outpost and stuck). Inner side when centred or when the outer gap is too narrow.
    const inner = s.kind === "hq" ? (laneX < 0 ? -1 : 1) : -Math.sign(s.x);
    let side = s.kind === "hq" || Math.abs(cx - s.x) < 0.05 ? inner : Math.sign(cx - s.x);
    if (Math.abs(s.x + side * clear) > ARENA.halfWidth - e.radius) side = inner;
    const sx = s.x + side * clear;
    const frontZ = s.z + f * (s.halfSize + e.radius + 0.3);
    pts.push({ x: sx, z: cz }, { x: sx, z: frontZ });
    cx = sx;
    cz = frontZ;
  }
  const onBridgeX = Math.abs(cx - laneX) <= ARENA.bridgeHalfWidth - e.radius * 0.5;
  if (cz * f < -ARENA.bridgeApproachZ || (Math.abs(cz) <= ARENA.bridgeApproachZ && cz * f < 0 && !onBridgeX)) pts.push({ x: laneX, z: -f * ARENA.bridgeApproachZ }, { x: laneX, z: f * ARENA.bridgeApproachZ });
  else if (Math.abs(cz) <= ARENA.bridgeApproachZ) pts.push({ x: laneX, z: f * ARENA.bridgeApproachZ });
  pts.push(target);
  return pts.map((p) => ({ x: q(p.x), z: q(p.z) }));
}

/** Pure step toward a point; returns the new position and remaining budget. */
function stepToward(x: number, z: number, tx: number, tz: number, budget: number): { x: number; z: number; left: number; heading: number | null } {
  const dx = tx - x;
  const dz = tz - z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-9) return { x: tx, z: tz, left: budget, heading: null };
  if (d <= budget) return { x: tx, z: tz, left: budget - d, heading: Math.atan2(dx, dz) };
  return { x: x + (dx / d) * budget, z: z + (dz / d) * budget, left: 0, heading: Math.atan2(dx, dz) };
}

interface Hit {
  ref: TargetRef;
  amount: number;
  src?: HitSource;
}

/** Cargo unloaded by a transport this tick (spawned by the match after combat). */
export interface Drop {
  owner: Slot;
  cardId: string;
  x: number;
  z: number;
}

const RIVER_LANE = () => ARENA.riverHalfDepth - 0.35;
/** River craft patrol: run to the far end of the channel, then turn around. */
function patrolWaypoints(e: Entity): { x: number; z: number }[] {
  const end = ARENA.halfWidth - 0.9;
  const f = forwardSign(e.owner);
  // Mirror-invariant: decide in the owner's frame (x·f), so mirrored boats pick mirrored ends.
  const toX = e.x * f > 0 ? -end * f : end * f;
  return [{ x: q(toX), z: q(Math.max(-RIVER_LANE(), Math.min(RIVER_LANE(), e.z))) }];
}

/** One combat/movement tick for all mobile units, emplacements, structures and mines. */
export function combatTick(m: Match): { hits: Hit[]; shielded: Set<number>; drops: Drop[] } {
  const hits: Hit[] = [];
  const drops: Drop[] = [];
  const ordered = [...m.entities.values()].sort((a, b) => a.id - b.id);

  // Covering Fire (owner decision 2026-12-02): own half = shield own units, enemy half = suppress
  // enemy units. Units inside the area at any time during the lifetime keep the effect until
  // expiry. Sets → no stacking; nothing persists after the effect entity is removed.
  const shielded = new Set<number>();
  const suppressed = new Set<number>();
  for (const fx of ordered) {
    if (fx.kind !== "effect" || fx.cardId !== "coverfire") continue;
    const offensive = fx.z * forwardSign(fx.owner) > 0; // centre on the enemy half
    const tagged = (fx.boostTagged ??= []);
    for (const u of ordered) {
      if (u.kind !== "ground" || tagged.includes(u.id)) continue;
      const eligible = offensive ? u.owner !== fx.owner : u.owner === fx.owner;
      if (eligible && Math.hypot(u.x - fx.x, u.z - fx.z) <= fx.radius) tagged.push(u.id);
    }
    for (const id of tagged) (offensive ? suppressed : shielded).add(id);
  }

  // Static obstacles (emplacements) do not move: movers slide around them instead of walking
  // into them and being pushed back forever (critic round 3 follow-up: bunker deadlock).
  const obstacles = ordered.filter((o) => o.kind === "emplacement" && o.hp > 0);
  const slide = (e: Entity, fromX: number, fromZ: number, toX: number, toZ: number): { x: number; z: number } => {
    let x = toX;
    let z = toZ;
    if (e.kind !== "ground") return { x, z };
    for (const o of obstacles) {
      const min = e.radius + o.radius + 0.02;
      const dx = x - o.x;
      const dz = z - o.z;
      const d = Math.hypot(dx, dz);
      if (d >= min) continue;
      // Tangent to the obstacle at the current position, oriented toward the intended motion.
      const rx = fromX - o.x;
      const rz = fromZ - o.z;
      const rl = Math.hypot(rx, rz) || 1;
      let tx = -rz / rl;
      let tz = rx / rl;
      const mx = toX - fromX;
      const mz = toZ - fromZ;
      if (tx * mx + tz * mz < 0) {
        tx = -tx;
        tz = -tz;
      }
      if (Math.abs(tx * mx + tz * mz) < 1e-9) {
        // Head-on: pick the side in the unit's own frame (mirror-invariant).
        const f = forwardSign(e.owner);
        if (tx * f < 0) {
          tx = -tx;
          tz = -tz;
        }
      }
      const len = Math.hypot(mx, mz);
      x = fromX + tx * len;
      z = fromZ + tz * len;
      // Keep outside the obstacle.
      const ox = x - o.x;
      const oz = z - o.z;
      const ol = Math.hypot(ox, oz) || 1;
      if (ol < min) {
        x = o.x + (ox / ol) * min;
        z = o.z + (oz / ol) * min;
      }
    }
    return { x, z };
  };

  // Phase 1: decisions from the start-of-tick snapshot (no entity moves until all have decided).
  const next = new Map<number, { x: number; z: number; heading: number }>();
  for (const e of ordered) {
    if (!isMobile(e) || e.hp <= 0) continue;
    // Transport helicopter: fly to the drop point, hover while unloading, fly home, leave.
    const tr = TRANSPORT[e.cardId];
    if (tr) {
      const home = e.route ? { x: e.route.fromX, z: e.route.fromZ } : { x: e.x, z: e.z };
      const goal = e.state === "exit" ? home : (e.target ?? home);
      let tx = e.x;
      let tz = e.z;
      let th = e.heading;
      if (e.state !== "exit" && e.unloadAt !== undefined) {
        if (m.tick >= e.unloadAt && !e.dropped) {
          e.dropped = true;
          const f = forwardSign(e.owner);
          tr.cargo.forEach((cardId, i) => drops.push({ owner: e.owner, cardId, x: q(e.x + (i - (tr.cargo.length - 1) / 2) * 1.2 * f), z: e.z }));
          e.state = "exit";
        }
      } else {
        const s = stepToward(e.x, e.z, goal.x, goal.z, e.speed * DT);
        tx = s.x;
        tz = s.z;
        if (s.heading !== null) th = s.heading;
        if (tx === goal.x && tz === goal.z) {
          if (e.state === "exit") e.expiresTick = m.tick;
          else e.unloadAt = m.tick + tr.unloadTicks;
        }
      }
      if (e.state !== "exit") e.state = e.unloadAt !== undefined ? "holding" : "moving";
      next.set(e.id, { x: q(tx), z: q(tz), heading: th });
      continue;
    }
    const naval = NAVAL.has(e.cardId);
    // Amphibious craft: land the embarked section on the enemy bank shortly after deploy (once).
    const amph = AMPHIBIOUS[e.cardId];
    if (amph && !e.dropped && m.tick - e.spawnTick >= amph.unloadAfterTicks) {
      e.dropped = true;
      const f = forwardSign(e.owner);
      const bankZ = q(f * (ARENA.riverHalfDepth + 0.7));
      amph.cargo.forEach((cardId, i) => drops.push({ owner: e.owner, cardId, x: q(Math.max(-ARENA.halfWidth + 0.8, Math.min(ARENA.halfWidth - 0.8, e.x + (i - (amph.cargo.length - 1) / 2) * 1.2 * f))), z: bankZ }));
    }
    const isMg = e.cardId === "mg58";
    if (isMg) e.weapon = (e.setup ?? 0) >= MG_TEAM.setupTicks ? MG_TEAM.deployed : (WEAPONS.mg58 ?? null);
    const w = e.weapon;
    const speed = e.speed;
    let nx = e.x;
    let nz = e.z;
    let heading = e.heading;
    let engaged = false;
    if (w) {
      const t = acquire(m, e, e.owner, e.x, e.z, w.range + AGGRO_EXTRA, true);
      // River craft only fight what is already in reach (they never leave the water to chase).
      if (t && naval && t.dist > w.range) {
        /* keep patrolling */
      } else if (t && (e.kind === "helicopter" || naval || sameRiverSide(e.z, t.z))) {
        engaged = true;
        heading = Math.atan2(t.x - e.x, t.z - e.z);
        // A dug-in (or digging/packing) machine-gun team cannot move.
        if (t.dist > w.range && !(isMg && (e.setup ?? 0) > 0)) {
          const s = stepToward(e.x, e.z, t.x, t.z, speed * DT);
          nx = s.x;
          nz = s.z;
        }
      } else if (t) e.aim = null;
    }
    if (isMg) {
      const inContact = engaged && nx === e.x && nz === e.z && e.aim !== null;
      const s0 = e.setup ?? 0;
      if (inContact) e.setup = Math.min(MG_TEAM.setupTicks, s0 + 1);
      else if (s0 > 0) e.setup = Math.max(0, s0 - MG_TEAM.setupTicks / MG_TEAM.packTicks);
      // Still dug in or packing up: hold position.
      if (!inContact && (e.setup ?? 0) > 0) {
        e.state = (e.setup ?? 0) >= MG_TEAM.setupTicks ? "deployed" : "holding";
        next.set(e.id, { x: e.x, z: e.z, heading });
        continue;
      }
    }
    if (!engaged) {
      if (e.waypoints.length === 0) e.waypoints = naval ? patrolWaypoints(e) : laneWaypoints(m, e);
      let budget = speed * DT;
      // A waypoint counts as reached within an arrival radius: separation can keep several units
      // from ever sitting exactly on a shared point (critic round 3: permanent deadlock).
      const arrive = Math.max(0.35, e.radius);
      while (e.waypoints.length > 1 && Math.hypot(e.waypoints[0]!.x - nx, e.waypoints[0]!.z - nz) <= arrive) e.waypoints.shift();
      // Pushed off the bridge line next to the river (separation/combat): re-path via the near approach
      // instead of grinding into the bank toward a waypoint across the water.
      if (e.kind === "ground" && e.waypoints.length > 0) {
        const wp0 = e.waypoints[0]!;
        const lx = ARENA.laneX[nx < 0 ? 0 : 1]!;
        if (Math.sign(wp0.z) !== Math.sign(nz) && Math.abs(nz) > ARENA.riverHalfDepth && Math.abs(nx - lx) > ARENA.bridgeHalfWidth - e.radius * 0.5)
          e.waypoints.unshift({ x: q(lx), z: q(Math.sign(nz) * ARENA.bridgeApproachZ) });
      }
      for (let guard = 0; budget > 0 && e.waypoints.length > 0 && guard < 8; guard++) {
        const wp = e.waypoints[0]!;
        const s = stepToward(nx, nz, wp.x, wp.z, budget);
        nx = s.x;
        nz = s.z;
        budget = s.left;
        if (s.heading !== null) heading = s.heading;
        if (nx === wp.x && nz === wp.z) e.waypoints.shift();
        else break;
      }
      // The final waypoint (hold point) is also reached within the radius: hold instead of jittering.
      if (e.waypoints.length === 1 && Math.hypot(e.waypoints[0]!.x - nx, e.waypoints[0]!.z - nz) <= arrive * 0.5) {
        e.waypoints.shift();
      }
    }
    e.state = isMg && (e.setup ?? 0) >= MG_TEAM.setupTicks ? "deployed" : engaged ? "engaging" : e.waypoints.length ? "moving" : "holding";
    const slid = slide(e, e.x, e.z, nx, nz);
    next.set(e.id, { x: q(slid.x), z: q(slid.z), heading });
  }
  // Phase 2: apply all moves at once.
  for (const e of ordered) {
    const n = next.get(e.id);
    if (!n) continue;
    e.x = n.x;
    e.z = n.z;
    e.heading = n.heading;
  }

  separate(m, ordered);

  // Attacks: decided from post-move positions; damage queued and applied simultaneously by the caller.
  const fire = (c: Combatant, owner: Slot, ax: number, az: number, byStructure = false) => {
    if (!c.weapon) return;
    if (c.cooldown > 0) c.cooldown--;
    const bOnly = isBuildingTargeter(c);
    let t = c.aim ? resolve(m, c.aim, ax, az, byStructure) : null;
    if (t && bOnly && t.ref.kind === "entity" && m.entities.get(t.ref.id)?.kind !== "emplacement") t = null;
    if (!t || t.dist > c.weapon.range || !((c.weapon.damage[t.cls] ?? 0) > 0)) {
      // Only ever lock onto something we can actually shoot right now.
      t = selectTarget(m, owner, c.weapon, ax, az, c.weapon.range, byStructure, bOnly);
      c.aim = t ? t.ref : null;
    }
    if (!t || c.cooldown > 0) return;
    const base = c.weapon.damage[t.cls]!;
    // Only units can be suppressed (structures have string ids).
    const cid = (c as unknown as { id: unknown }).id;
    const isSuppressed = typeof cid === "number" && suppressed.has(cid);
    // Unit-vs-unit fights are scaled up (short CR-style duels); structure damage is unchanged.
    const scaled = typeof cid === "number" && t.ref.kind === "entity" ? base * UNIT_DAMAGE_SCALE : base;
    const srcCard = typeof cid === "number" ? (c as Entity).cardId : `tower_${(c as unknown as { kind: string }).kind}`;
    hits.push({ ref: t.ref, amount: isSuppressed ? scaled * COVERING_FIRE.suppressedDamageMultiplier : scaled, src: { owner, cardId: srcCard } });
    c.cooldown = c.weapon.intervalTicks;
    c.shotTick = m.tick;
    c.aimX = t.x;
    c.aimZ = t.z;
  };
  for (const e of ordered) {
    if (e.hp <= 0 || !e.weapon) continue;
    if (e.kind === "emplacement" || isMobile(e)) fire(e, e.owner, e.x, e.z);
    // Secondary missile (Strb 90 RBS 17): own cooldown, vehicles and buildings only.
    const mw = NAVAL_MISSILE[e.cardId];
    if (mw) {
      if ((e.missileCooldown ?? 0) > 0) e.missileCooldown = e.missileCooldown! - 1;
      else {
        const t = selectTarget(m, e.owner, mw, e.x, e.z, mw.range);
        if (t && (mw.damage[t.cls] ?? 0) > 0) {
          const base = mw.damage[t.cls]!;
          const amount = (t.ref.kind === "entity" ? base * UNIT_DAMAGE_SCALE : base) * (suppressed.has(e.id) ? COVERING_FIRE.suppressedDamageMultiplier : 1);
          hits.push({ ref: t.ref, amount, src: { owner: e.owner, cardId: e.cardId } });
          e.missileCooldown = mw.intervalTicks;
          e.shotTick = m.tick;
          e.aimX = t.x;
          e.aimZ = t.z;
        }
      }
    }
  }
  for (const s of m.structures) {
    if (s.hp <= 0 || !s.weapon) continue;
    fire(s, s.owner, s.x, s.z, true);
  }

  // Mines: one bounded vehicle-only damage event each, then consumed. A vehicle is hit by at
  // most one mine per tick, and never after it is already doomed this tick.
  const pending = new Map<number, number>();
  for (const h of hits) if (h.ref.kind === "entity") pending.set(h.ref.id, (pending.get(h.ref.id) ?? 0) + h.amount);
  const minedThisTick = new Set<number>();
  for (const mine of ordered) {
    if (mine.kind !== "mine" || mine.hp <= 0) continue;
    let victim: Entity | null = null;
    let bd = Infinity;
    const f = forwardSign(mine.owner);
    for (const v of ordered) {
      if (v.owner === mine.owner || v.kind !== "ground" || v.hp <= 0 || minedThisTick.has(v.id)) continue;
      if (v.targetClass !== "light" && v.targetClass !== "armor") continue;
      if (v.hp - (pending.get(v.id) ?? 0) <= 0) continue;
      const d = Math.hypot(v.x - mine.x, v.z - mine.z);
      if (d > MINES.triggerRadius) continue;
      if (d < bd || (d === bd && victim && v.x * f < victim.x * f)) {
        victim = v;
        bd = d;
      }
    }
    if (victim) {
      minedThisTick.add(victim.id);
      hits.push({ ref: { kind: "entity", id: victim.id }, amount: MINES.damage, src: { owner: mine.owner, cardId: "mines" } });
      pending.set(victim.id, (pending.get(victim.id) ?? 0) + MINES.damage);
      mine.hp = 0;
      m.events.push({ id: `mine:${mine.id}`, type: "mine_triggered", entityId: mine.id, victimId: victim.id, x: mine.x, z: mine.z, tick: m.tick });
    }
  }

  return { hits, shielded, drops };
}

/**
 * Simultaneous, order-independent separation: every displacement is computed from the same
 * post-move snapshot, quantized, summed exactly, then applied. Then structure footprints and the
 * river constraint (push back along z onto the bank, never sideways teleports).
 */
function separate(m: Match, ordered: Entity[]) {
  const movers = ordered.filter((e) => isMobile(e) && e.hp > 0);
  const statics = ordered.filter((e) => e.kind === "emplacement" && e.hp > 0);
  const disp = new Map<number, { x: number; z: number }>(movers.map((e) => [e.id, { x: 0, z: 0 }]));
  for (let i = 0; i < movers.length; i++) {
    const a = movers[i]!;
    const layerOf = (u: Entity) => (u.kind === "helicopter" ? 2 : NAVAL.has(u.cardId) ? 1 : 0);
    const aLayer = layerOf(a);
    for (let j = i + 1; j < movers.length; j++) {
      const b = movers[j]!;
      if (aLayer !== layerOf(b)) continue; // ground, water and air layers don't collide
      let dx = b.x - a.x;
      let dz = b.z - a.z;
      let d = Math.hypot(dx, dz);
      const min = a.radius + b.radius;
      if (d >= min) continue;
      if (d < 1e-6) {
        // Exact overlap: split laterally in each unit's own frame (mirror-invariant).
        if (a.owner !== b.owner) {
          dx = 0;
          dz = forwardSign(a.owner) * 1e-3;
        } else {
          dx = forwardSign(a.owner) * 1e-3;
          dz = 0;
        }
        d = 1e-3;
      }
      const push = (min - d) / 2;
      const px = q((dx / d) * push);
      const pz = q((dz / d) * push);
      const da = disp.get(a.id)!;
      const db = disp.get(b.id)!;
      da.x -= px;
      da.z -= pz;
      db.x += px;
      db.z += pz;
    }
  }
  for (const a of movers) {
    const d = disp.get(a.id)!;
    a.x = q(a.x + d.x);
    a.z = q(a.z + d.z);
  }
  for (const a of movers) {
    if (a.kind === "helicopter") continue;
    if (NAVAL.has(a.cardId)) {
      // River craft stay in the channel.
      a.z = q(Math.max(-RIVER_LANE(), Math.min(RIVER_LANE(), a.z)));
      a.x = q(Math.max(-ARENA.halfWidth + 0.6, Math.min(ARENA.halfWidth - 0.6, a.x)));
      continue;
    }
    const f = forwardSign(a.owner);
    // Emplacements: push out, nearest first in the unit's own frame (order-independent for mirrors).
    const near = statics.filter((s) => Math.hypot(a.x - s.x, a.z - s.z) < a.radius + s.radius);
    near.sort((s1, s2) => Math.hypot(a.x - s1.x, a.z - s1.z) - Math.hypot(a.x - s2.x, a.z - s2.z) || s1.x * f - s2.x * f);
    for (const s of near) pushOut(a, s.x, s.z, a.radius + s.radius, f);
    for (const s of m.structures) {
      if (s.hp <= 0) continue;
      const lim = s.halfSize + a.radius * 0.8;
      const dx = a.x - s.x;
      const dz = a.z - s.z;
      if (Math.abs(dx) < lim && Math.abs(dz) < lim) {
        if (Math.abs(dx) > Math.abs(dz)) a.x = q(s.x + (dx < 0 ? -lim : lim));
        else a.z = q(s.z + (dz < 0 ? -lim : dz > 0 ? lim : -f * lim));
      }
    }
    // River: off a bridge, a ground unit is pushed back onto its bank along z.
    const band = ARENA.riverHalfDepth + a.radius;
    if (Math.abs(a.z) < band) {
      const onBridge = ARENA.laneX.some((lx) => Math.abs(a.x - lx) <= ARENA.bridgeHalfWidth - a.radius * 0.5);
      if (!onBridge) a.z = q(a.z > 0 ? band : a.z < 0 ? -band : -f * band);
    }
    a.x = q(Math.max(-ARENA.halfWidth + a.radius, Math.min(ARENA.halfWidth - a.radius, a.x)));
    a.z = q(Math.max(-ARENA.halfLength + a.radius, Math.min(ARENA.halfLength - a.radius, a.z)));
  }
}

function pushOut(a: Entity, x: number, z: number, min: number, f: 1 | -1) {
  const dx = a.x - x;
  const dz = a.z - z;
  const d = Math.hypot(dx, dz);
  if (d >= min) return;
  if (d < 1e-6) {
    a.z = q(z - f * min);
    return;
  }
  a.x = q(x + (dx / d) * min);
  a.z = q(z + (dz / d) * min);
}
