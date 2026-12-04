/**
 * Canonical arena coordinate system (shared by server, replay, tests, protocol).
 *
 * - Units: metres. Ground plane is XZ. +Z points from slot 0's side toward slot 1's side.
 *   (With the camera behind slot 0 looking +Z, world +X appears on slot 0's screen LEFT; the
 *   arena is point-symmetric so this has no gameplay consequence.)
 * - Slot 0 ("south") owns z < 0 and sees its side at the bottom of the screen.
 * - Slot 1 ("north") owns z > 0. Its client rotates the CAMERA 180°, never the coordinates.
 * - The arena is mirror-symmetric under (x, z) -> (-x, -z) (point symmetry), so both
 *   players get identical geometry, lanes and path lengths.
 */
export type Slot = 0 | 1;

export const ARENA_VERSION = "arena-v2";

export const ARENA = {
  halfWidth: 9,
  halfLength: 16,
  /** River occupies |z| < riverHalfDepth. Only crossable on bridges by ground units. */
  riverHalfDepth: 1.1,
  /** Exactly two lanes / crossings. */
  laneX: [-5.5, 5.5] as const,
  bridgeHalfWidth: 1.5,
  /** Distance from centre line at which ground units enter/leave a bridge. */
  bridgeApproachZ: 1.9,
  hq: { z: 13.6, halfSize: 1.7 },
  outpost: { z: 11.6, halfSize: 1.15 },
  deploy: {
    /** Own-half ground deployment band, measured as distance from the centre line. */
    minAbsZ: 2.2,
    maxAbsZ: 15.4,
    maxAbsX: 8.4,
    /** Clearance around structures in which nothing can be deployed. */
    structureClearance: 0.6,
  },
} as const;

/** Direction toward the enemy along Z for a slot. */
export function forwardSign(slot: Slot): 1 | -1 {
  return slot === 0 ? 1 : -1;
}

export function opponent(slot: Slot): Slot {
  return slot === 0 ? 1 : 0;
}

export type StructureKind = "hq" | "outpost";

export interface StructureDef {
  /** Stable id: e.g. "s0-hq", "s0-op0" (lane 0), "s1-op1". */
  id: string;
  owner: Slot;
  kind: StructureKind;
  lane: 0 | 1 | null;
  x: number;
  z: number;
  halfSize: number;
}

export function structureDefs(): StructureDef[] {
  const out: StructureDef[] = [];
  for (const owner of [0, 1] as Slot[]) {
    const back = -forwardSign(owner); // own side sign
    out.push({ id: `s${owner}-hq`, owner, kind: "hq", lane: null, x: 0, z: back * ARENA.hq.z, halfSize: ARENA.hq.halfSize });
    ARENA.laneX.forEach((lx, lane) => {
      out.push({
        id: `s${owner}-op${lane}`,
        owner,
        kind: "outpost",
        lane: lane as 0 | 1,
        x: lx,
        z: back * ARENA.outpost.z,
        halfSize: ARENA.outpost.halfSize,
      });
    });
  }
  return out;
}

/** Lane index for a canonical x position. */
export function laneOf(x: number): 0 | 1 {
  return x < 0 ? 0 : 1;
}

export function inArenaBounds(x: number, z: number): boolean {
  return Number.isFinite(x) && Number.isFinite(z) && Math.abs(x) <= ARENA.halfWidth && Math.abs(z) <= ARENA.halfLength;
}

export function onBridge(x: number, z: number): boolean {
  if (Math.abs(z) > ARENA.bridgeApproachZ) return false;
  return ARENA.laneX.some((lx) => Math.abs(x - lx) <= ARENA.bridgeHalfWidth);
}
