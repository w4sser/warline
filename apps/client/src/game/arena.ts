/** Arena: Nordic training ground per Battle Art Direction v0.1. Visual only; collision/rules live in @warline/content. */
import * as THREE from "three";
import { ARENA, structureDefs } from "@warline/content";
import { PAL, TEAM_COLOR } from "./palette.ts";
import { colorize, conifer, hq, merge, outpost, rock } from "./models.ts";
import { createWater } from "./water.ts";
import { flattenAsset, instantiate, type UnitAsset } from "./assets.ts";
import { FOREST_FLOOR, TERRAIN, groundGeometry, groundHeight, outerGeometry, paintTerrain } from "./terrain.ts";

export interface ArenaHandles {
  group: THREE.Group;
  structures: Map<string, THREE.Mesh>;
  water: THREE.Mesh;
  /** Advance the water shader (presentation only). */
  updateWater(timeSec: number): void;
  /** Swap procedural props for imported GLB props once loaded (presentation only). */
  applyProps(get: (key: string) => UnitAsset | undefined): void;
  dispose(): void;
}

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function buildArena(material: THREE.Material, localSlot: 0 | 1): ArenaHandles {
  const group = new THREE.Group();
  const rand = seeded(7);

  // Painted battlefield ground with a shallow river channel (terrain.ts) + flat forest floor beyond.
  const groundTex = paintTerrain();
  const groundMat = new THREE.MeshLambertMaterial({ map: groundTex });
  const groundMesh = new THREE.Mesh(groundGeometry(), groundMat);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);
  const outerMat = new THREE.MeshLambertMaterial({ color: new THREE.Color(FOREST_FLOOR) });
  const outer = new THREE.Mesh(merge(outerGeometry()), outerMat);
  outer.receiveShadow = true;
  group.add(outer);

  // Static props (bridges) merged into ONE vertex-coloured mesh (1 draw call).
  const staticParts: THREE.BufferGeometry[] = [];
  const solid = (w: number, h: number, d: number, color: number, x: number, y: number, z: number) => {
    staticParts.push(colorize(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color));
  };
  const flat = (w: number, d: number, color: number, x: number, z: number, y: number) => {
    staticParts.push(colorize(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z), color));
  };

  // River: one muted teal strip in the channel, simple scrolling UV.
  const waterFx = createWater(2.6);
  waterFx.material.map!.repeat.set(80 / 9, 1);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(80, 2.6).rotateX(-Math.PI / 2), waterFx.material);
  water.position.y = TERRAIN.waterY;
  water.receiveShadow = true;
  group.add(water);

  // Bridges (exactly two, identical footprints): concrete deck panels, low parapets, piers, wing walls.
  const deckHalf = 1.9;
  const bw = ARENA.bridgeHalfWidth;
  for (const lx of ARENA.laneX) {
    solid(bw * 2, 0.16, deckHalf * 2, PAL.concrete, lx, -0.03, 0);
    for (let k = -3; k <= 3; k++) flat(bw * 2, 0.035, PAL.concreteDark, lx, k * ((deckHalf * 2) / 6.5), 0.052);
    flat(0.03, deckHalf * 2, PAL.concreteDark, lx, 0, 0.053);
    for (const sx of [-1, 1]) {
      const px = lx + sx * (bw + 0.07);
      solid(0.14, 0.14, deckHalf * 2, PAL.concreteLight, px, 0.12, 0);
      for (let k = -3; k <= 3; k++) solid(0.18, 0.2, 0.16, PAL.concreteDark, px, 0.15, k * ((deckHalf * 2) / 6.2));
      // Girder edge (visible above the water) and wing walls into the banks.
      solid(0.12, 0.22, deckHalf * 2, PAL.concreteDark, lx + sx * (bw - 0.1), -0.2, 0);
      for (const sz of [-1, 1]) solid(0.22, 0.42, 0.7, PAL.concreteDark, px + sx * 0.12, -0.08, sz * (deckHalf - 0.15));
    }
    for (const sz of [-1, 1]) solid(bw * 1.4, 0.3, 0.26, PAL.concreteDark, lx, (TERRAIN.bedY - 0.11) / 2 - 0.05, sz * 0.55);
  }

  const staticMesh = new THREE.Mesh(merge(staticParts), material);
  staticMesh.receiveShadow = true;
  staticMesh.castShadow = true;
  group.add(staticMesh);

  // Structures (team panels: own team blue, enemy red — relative to the local viewer).
  const structures = new Map<string, THREE.Mesh>();
  for (const s of structureDefs()) {
    const team = TEAM_COLOR[s.owner === localSlot ? 0 : 1];
    const geo = s.kind === "hq" ? hq(team) : outpost(team);
    const m = new THREE.Mesh(geo, material);
    m.position.set(s.x, 0, s.z);
    m.rotation.y = s.owner === 0 ? 0 : Math.PI; // panels face the river
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    structures.set(s.id, m);
  }

  // Decoration at the margins only (never implies cover inside the arena).
  const treeGeo = conifer();
  const rockGeo = rock();
  const treePts: { x: number; z: number; s: number }[] = [];
  const rockPts: { x: number; z: number; s: number; r: number; y: number }[] = [];
  const outside = (x: number, z: number) => Math.abs(x) > ARENA.halfWidth + 0.8 || Math.abs(z) > ARENA.halfLength + 0.8;
  for (let i = 0; i < 900 && treePts.length < 220; i++) {
    const x = (rand() - 0.5) * 36;
    const z = (rand() - 0.5) * 52;
    if (!outside(x, z) || Math.abs(z) < TERRAIN.bankOut + 0.3) continue;
    // Denser, larger forest further from the arena edge (frames the battlefield like a diorama).
    const far = Math.max(Math.abs(x) - ARENA.halfWidth, Math.abs(z) - ARENA.halfLength);
    if (far < 1.6 && rand() < 0.45) continue;
    treePts.push({ x, z, s: 0.75 + rand() * 0.55 + Math.min(0.5, far * 0.08) });
  }
  // Granite: chunky clusters along the river banks (never on bridge approaches) + a few at the edges.
  for (let i = 0; i < 140 && rockPts.length < 64; i++) {
    const onBank = i < 110;
    const s = rand() < 0.5 ? -1 : 1;
    const x = onBank ? (rand() - 0.5) * 2 * (ARENA.halfWidth + 3) : s * (ARENA.halfWidth + 0.8 + rand() * 4);
    const zb = 1.18 + rand() * 0.38;
    const z = onBank ? (rand() < 0.5 ? -1 : 1) * zb : (rand() - 0.5) * 34;
    if (onBank && ARENA.laneX.some((lx) => Math.abs(x - lx) < ARENA.bridgeHalfWidth + 0.7)) continue;
    const sz = onBank ? 0.22 + rand() * 0.32 : 0.5 + rand() * 0.7;
    rockPts.push({ x, z, s: sz, r: rand() * 6, y: onBank ? groundHeight(z) - sz * 0.15 : 0.05 });
    // Cluster: a smaller companion next to bank rocks.
    if (onBank && rand() < 0.6) rockPts.push({ x: x + (rand() - 0.5) * 0.7, z: z + (rand() - 0.5) * 0.25, s: sz * 0.55, r: rand() * 6, y: groundHeight(z) - sz * 0.1 });
  }
  // Two tree sets: conifers (AD default) and a broadleaf variant (owner asset) on alternate spots.
  const conPts = treePts.filter((_, i) => i % 2 === 0);
  const broadPts = treePts.filter((_, i) => i % 2 === 1);
  const trees = new THREE.InstancedMesh(treeGeo, material, conPts.length);
  const broad = new THREE.InstancedMesh(treeGeo, material, broadPts.length);
  const rocks = new THREE.InstancedMesh(rockGeo, material, rockPts.length);
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const placeTrees = (im: THREE.InstancedMesh, pts: typeof treePts) =>
    pts.forEach((t, i) => {
      q.setFromEuler(new THREE.Euler(0, t.x * 3.1, 0));
      mtx.compose(new THREE.Vector3(t.x, 0, t.z), q, new THREE.Vector3(t.s, t.s, t.s));
      im.setMatrixAt(i, mtx);
    });
  placeTrees(trees, conPts);
  placeTrees(broad, broadPts);
  rockPts.forEach((r, i) => {
    q.setFromEuler(new THREE.Euler(0, r.r, 0));
    mtx.compose(new THREE.Vector3(r.x, r.y, r.z), q, new THREE.Vector3(r.s, r.s, r.s));
    rocks.setMatrixAt(i, mtx);
  });
  trees.castShadow = true;
  broad.castShadow = true;
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  group.add(trees, broad, rocks);
  const propGeos: THREE.BufferGeometry[] = [];

  return {
    group,
    structures,
    water,
    updateWater: (t) => waterFx.update(t),
    applyProps(get) {
      const tree = get("prop:tree");
      const f = tree && flattenAsset(tree);
      if (f) {
        broad.geometry = f.geometry;
        broad.material = f.material;
        propGeos.push(f.geometry);
      }
      const spruce = get("prop:spruce");
      const fs = spruce && flattenAsset(spruce);
      if (fs) {
        trees.geometry = fs.geometry;
        trees.material = fs.material;
        propGeos.push(fs.geometry);
      }
      const rock = get("prop:rock");
      const fr = rock && flattenAsset(rock);
      if (fr) {
        rocks.geometry = fr.geometry;
        rocks.material = fr.material;
        propGeos.push(fr.geometry);
      }
      const bridge = get("prop:bridge");
      if (bridge) {
        // Bridges are the only procedural static parts: hide them and place two GLB bridges on the same footprints.
        staticMesh.visible = false;
        for (const lx of ARENA.laneX) {
          const b = instantiate(bridge).model;
          b.position.set(lx, 0, 0);
          b.traverse((o) => {
            if ((o as THREE.Mesh).isMesh) {
              o.castShadow = true;
              o.receiveShadow = true;
            }
          });
          group.add(b);
        }
      }
    },
    dispose() {
      for (const g of propGeos) g.dispose();
      groundTex.dispose();
      waterFx.dispose();
      groundMat.dispose();
      outerMat.dispose();
    },
  };
}
