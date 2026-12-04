import { ARENA, forwardSign, inArenaBounds, structureDefs, type Slot } from "./arena.ts";
import { getCard, type PlacementRule } from "./cards.ts";

export type PlacementResult = { ok: true } | { ok: false; reason: PlacementRejectReason };
export type PlacementRejectReason = "unknown_card" | "out_of_bounds" | "wrong_half" | "river" | "structure" | "deploy_zone";

const STRUCTURES = structureDefs();

/**
 * Pure placement legality check. Shared by the authoritative simulation and by client
 * previews (the client result is advisory only; the server re-validates every command).
 */
/**
 * @param forwardLanes lanes (0/1) where the ENEMY outpost has fallen: the deploying slot may then
 * place MOBILE GROUND cards (not emplacements, mines, helicopters or effects) in that lane on the
 * enemy half up to the outpost line.
 */
export function checkPlacement(slot: Slot, cardId: string, x: number, z: number, forwardLanes: readonly boolean[] = [false, false]): PlacementResult {
  const card = getCard(cardId);
  if (!card) return { ok: false, reason: "unknown_card" };
  if (!inArenaBounds(x, z)) return { ok: false, reason: "out_of_bounds" };
  // Emplacements must leave a passable corridor next to structures (units would otherwise wedge).
  if (card.kind === "emplacement" && hitsStructure(x, z, 1.8)) return { ok: false, reason: "structure" };
  // …and must not plug a bridgehead (units squeezed between it and the river bank wedge).
  if (card.kind === "emplacement" && Math.abs(z) < ARENA.bridgeApproachZ + 1.4 && ARENA.laneX.some((lx) => Math.abs(x - lx) < ARENA.bridgeHalfWidth + 1.6)) return { ok: false, reason: "structure" };
  return checkRule(slot, card.placement, x, z, card.kind === "ground" ? forwardLanes : [false, false]);
}

function checkRule(slot: Slot, rule: PlacementRule, x: number, z: number, forwardLanes: readonly boolean[]): PlacementResult {
  const own = z * -forwardSign(slot); // positive when on own half
  const d = ARENA.deploy;
  switch (rule) {
    case "ownGround": {
      if (own <= 0) {
        // Forward deployment area: enemy half, in a lane whose enemy Outpost has been destroyed,
        // between the river and the (former) Outpost line.
        const lane = x < 0 ? 0 : 1;
        const depth = -own;
        if (forwardLanes[lane] && depth >= d.minAbsZ && depth <= ARENA.outpost.z && Math.abs(x) <= d.maxAbsX && Math.abs(x) >= 1.0) {
          if (hitsStructure(x, z)) return { ok: false, reason: "structure" };
          return { ok: true };
        }
        return { ok: false, reason: "wrong_half" };
      }
      if (own < d.minAbsZ || own > d.maxAbsZ || Math.abs(x) > d.maxAbsX) return { ok: false, reason: "deploy_zone" };
      if (hitsStructure(x, z)) return { ok: false, reason: "structure" };
      return { ok: true };
    }
    case "ownArea": {
      if (own <= 0) return { ok: false, reason: "wrong_half" };
      if (own < ARENA.riverHalfDepth || own > d.maxAbsZ || Math.abs(x) > d.maxAbsX) return { ok: false, reason: "deploy_zone" };
      return { ok: true };
    }
    case "enemyGround": {
      if (own >= 0) return { ok: false, reason: "wrong_half" };
      if (-own < ARENA.riverHalfDepth) return { ok: false, reason: "river" };
      if (Math.abs(x) > d.maxAbsX || -own > d.maxAbsZ) return { ok: false, reason: "deploy_zone" };
      return { ok: true };
    }
    case "river": {
      // River craft: inside the channel, clear of the two bridges.
      if (Math.abs(z) > ARENA.riverHalfDepth - 0.3 || Math.abs(x) > ARENA.halfWidth - 0.8) return { ok: false, reason: "deploy_zone" };
      if (ARENA.laneX.some((lx) => Math.abs(x - lx) < ARENA.bridgeHalfWidth + 0.4)) return { ok: false, reason: "deploy_zone" };
      return { ok: true };
    }
    case "anyGround": {
      // Air-landed drop point: any dry ground on the map, clear of structures.
      if (Math.abs(x) > d.maxAbsX || Math.abs(z) > d.maxAbsZ) return { ok: false, reason: "deploy_zone" };
      if (Math.abs(z) < ARENA.riverHalfDepth + 0.6) return { ok: false, reason: "river" };
      if (hitsStructure(x, z)) return { ok: false, reason: "structure" };
      return { ok: true };
    }
    case "anyArea":
    case "anyAir": {
      if (Math.abs(x) > d.maxAbsX || Math.abs(z) > d.maxAbsZ) return { ok: false, reason: "deploy_zone" };
      return { ok: true };
    }
  }
}

function hitsStructure(x: number, z: number, extra = 0): boolean {
  const c = ARENA.deploy.structureClearance + extra;
  return STRUCTURES.some((s) => Math.abs(x - s.x) <= s.halfSize + c && Math.abs(z - s.z) <= s.halfSize + c);
}

/** Snap search offsets (owner frame), deterministic order: distance, then toward own side, then x. */
const SNAP_OFFSETS: { dx: number; dz: number }[] = (() => {
  const out: { dx: number; dz: number; d: number }[] = [];
  const step = 0.2;
  const n = Math.round(2.6 / step);
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      const dx = i * step;
      const dz = j * step;
      const d = Math.hypot(dx, dz);
      if (d > 0 && d <= 2.6) out.push({ dx, dz, d });
    }
  out.sort((a, b) => a.d - b.d || a.dz - b.dz || a.dx - b.dx);
  return out.map(({ dx, dz }) => ({ dx, dz }));
})();

export type ResolvedPlacement = { ok: true; x: number; z: number; snapped: boolean } | { ok: false; reason: PlacementRejectReason };

/**
 * Placement with snapping (owner request): if the exact point is illegal only because it is too
 * close to a structure or just outside the deploy band, use the nearest legal point within 2.6 m.
 * Mirror-fair: offsets are applied in the deploying slot's frame. Used by the authoritative
 * simulation; the client calls the same function for its preview.
 */
export function resolvePlacement(slot: Slot, cardId: string, x: number, z: number, forwardLanes: readonly boolean[] = [false, false]): ResolvedPlacement {
  const first = checkPlacement(slot, cardId, x, z, forwardLanes);
  if (first.ok) return { ok: true, x, z, snapped: false };
  if (first.reason !== "structure" && first.reason !== "deploy_zone" && first.reason !== "river" && first.reason !== "out_of_bounds") return first;
  const f = -forwardSign(slot); // +1 in the owner's frame = toward own baseline
  for (const o of SNAP_OFFSETS) {
    const nx = x + o.dx * f;
    const nz = z - o.dz * f; // dz < 0 first = toward own side
    if (checkPlacement(slot, cardId, nx, nz, forwardLanes).ok) return { ok: true, x: nx, z: nz, snapped: true };
  }
  return first;
}
