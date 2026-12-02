/** Greybox arena: stylized Nordic training ground. Visual only; collision/rules live in @warline/content. */
import * as THREE from "three";
import { ARENA, structureDefs } from "@warline/content";
import { PAL, TEAM_COLOR } from "./palette.ts";
import { colorize, conifer, hq, merge, outpost, rock } from "./models.ts";

export interface ArenaHandles {
  group: THREE.Group;
  structures: Map<string, THREE.Mesh>;
  water: THREE.Mesh;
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

  // Ground with broad vertex-colour variation (no textures).
  const W = 60;
  const L = 80;
  const ground = new THREE.PlaneGeometry(W, L, 60, 80);
  ground.rotateX(-Math.PI / 2);
  const pos = ground.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  const cA = new THREE.Color(PAL.grass);
  const cB = new THREE.Color(PAL.grassLight);
  const cC = new THREE.Color(PAL.grassDark);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const n = 0.5 + 0.25 * Math.sin(x * 0.35 + z * 0.12) + 0.25 * Math.sin(z * 0.41 - x * 0.2);
    tmp.copy(cA).lerp(n > 0.6 ? cB : cC, Math.abs(n - 0.55) * 0.6);
    colors.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  ground.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const groundMesh = new THREE.Mesh(ground, material);
  group.add(groundMesh);

  // All static ground decals and bridges are merged into ONE vertex-coloured mesh (1 draw call).
  const staticParts: THREE.BufferGeometry[] = [];
  const flat = (w: number, d: number, color: number, x: number, z: number, y = 0.01) => {
    staticParts.push(colorize(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z), color));
  };
  const solid = (w: number, h: number, d: number, color: number, x: number, y: number, z: number) => {
    staticParts.push(colorize(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color));
  };

  // Dirt lanes: HQ apron -> outposts -> bridges, both halves.
  for (const sgn of [-1, 1]) {
    for (const lx of ARENA.laneX) {
      const z0 = sgn * (ARENA.riverHalfDepth + 0.1);
      const z1 = sgn * (ARENA.outpost.z + 2.2);
      flat(2.1, Math.abs(z1 - z0), PAL.dirt, lx, (z0 + z1) / 2, 0.012);
    }
    flat(ARENA.laneX[1] * 2 + 2.1, 1.6, PAL.dirt, 0, sgn * (ARENA.outpost.z + 2.6), 0.013);
    flat(2.4, 2.4, PAL.dirtDark, 0, sgn * (ARENA.hq.z - 2.6), 0.014);
  }
  // Playable boundary hint: subtle darker edge strip (no grid).
  for (const sx of [-1, 1]) flat(0.25, ARENA.halfLength * 2, PAL.grassDark, sx * (ARENA.halfWidth + 0.15), 0, 0.011);

  // River with banks.
  const water = new THREE.Mesh(new THREE.PlaneGeometry(W, ARENA.riverHalfDepth * 2).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: PAL.water }));
  water.position.y = 0.02;
  group.add(water);
  for (const sz of [-1, 1]) flat(W, 0.25, PAL.dirtDark, 0, sz * (ARENA.riverHalfDepth + 0.08), 0.021);
  for (let i = 0; i < 6; i++) flat(1.2 + rand() * 2, 0.12, PAL.waterLight, -8 + rand() * 16, (rand() - 0.5) * 1.2, 0.022);

  // Bridges (exactly two).
  for (const lx of ARENA.laneX) {
    const deckLen = ARENA.riverHalfDepth * 2 + 1.4;
    solid(ARENA.bridgeHalfWidth * 2, 0.22, deckLen, PAL.wood, lx, 0.11, 0);
    for (let k = -3; k <= 3; k++) solid(ARENA.bridgeHalfWidth * 2, 0.02, 0.06, PAL.woodDark, lx, 0.23, k * (deckLen / 7));
    for (const sx of [-1, 1]) solid(0.18, 0.35, deckLen, PAL.concrete, lx + sx * (ARENA.bridgeHalfWidth + 0.05), 0.3, 0);
  }

  const staticMesh = new THREE.Mesh(merge(staticParts), material);
  group.add(staticMesh);

  // Structures (team panels: own team blue, enemy red — relative to the local viewer).
  const structures = new Map<string, THREE.Mesh>();
  for (const s of structureDefs()) {
    const team = TEAM_COLOR[s.owner === localSlot ? 0 : 1];
    const geo = s.kind === "hq" ? hq(team) : outpost(team);
    const m = new THREE.Mesh(geo, material);
    m.position.set(s.x, 0, s.z);
    m.rotation.y = s.owner === 0 ? 0 : Math.PI; // panels face the river
    group.add(m);
    structures.set(s.id, m);
  }

  // Decoration at the margins only (never implies cover inside the arena).
  const treeGeo = conifer();
  const rockGeo = rock();
  const treePts: { x: number; z: number; s: number }[] = [];
  const rockPts: { x: number; z: number; s: number; r: number }[] = [];
  const outside = (x: number, z: number) => Math.abs(x) > ARENA.halfWidth + 0.8 || Math.abs(z) > ARENA.halfLength + 0.8;
  for (let i = 0; i < 260 && treePts.length < 150; i++) {
    const x = (rand() - 0.5) * 34;
    const z = (rand() - 0.5) * 50;
    if (!outside(x, z) || Math.abs(z) < ARENA.riverHalfDepth + 0.6) continue;
    treePts.push({ x, z, s: 0.8 + rand() * 0.6 });
  }
  // Clustered rocks: river banks inside margins and edges.
  for (let i = 0; i < 26; i++) {
    const onBank = i < 12;
    const x = onBank ? -8.5 + rand() * 17 : (rand() < 0.5 ? -1 : 1) * (ARENA.halfWidth + 0.6 + rand() * 4);
    const z = onBank ? (rand() < 0.5 ? -1 : 1) * (ARENA.riverHalfDepth + 0.35) : (rand() - 0.5) * 34;
    if (onBank && ARENA.laneX.some((lx) => Math.abs(x - lx) < ARENA.bridgeHalfWidth + 0.6)) continue;
    rockPts.push({ x, z, s: onBank ? 0.35 + rand() * 0.25 : 0.6 + rand() * 0.8, r: rand() * 6 });
  }
  const trees = new THREE.InstancedMesh(treeGeo, material, treePts.length);
  const rocks = new THREE.InstancedMesh(rockGeo, material, rockPts.length);
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  treePts.forEach((t, i) => {
    q.setFromEuler(new THREE.Euler(0, t.x * 3.1, 0));
    mtx.compose(new THREE.Vector3(t.x, 0, t.z), q, new THREE.Vector3(t.s, t.s, t.s));
    trees.setMatrixAt(i, mtx);
  });
  rockPts.forEach((r, i) => {
    q.setFromEuler(new THREE.Euler(0, r.r, 0));
    mtx.compose(new THREE.Vector3(r.x, 0.05, r.z), q, new THREE.Vector3(r.s, r.s, r.s));
    rocks.setMatrixAt(i, mtx);
  });
  group.add(trees, rocks);

  return { group, structures, water };
}
