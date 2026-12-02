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
