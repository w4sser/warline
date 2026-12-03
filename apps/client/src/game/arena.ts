/** Greybox arena: stylized Nordic training ground. Visual only; collision/rules live in @warline/content. */
import * as THREE from "three";
import { ARENA, structureDefs } from "@warline/content";
import { PAL, TEAM_COLOR } from "./palette.ts";
import { colorize, conifer, hq, merge, outpost, rock } from "./models.ts";

export interface ArenaHandles {
  group: THREE.Group;
  structures: Map<string, THREE.Mesh>;
  water: THREE.Mesh;
  /** Scrolled each frame for flowing water (presentation only). */
  waterTex: THREE.Texture;
  dispose(): void;
}

/** Subtle CR-style 2×2 checker with speckle — multiplied with the ground's vertex colours. */
function grassTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = seeded(11);
  for (let ty = 0; ty < 2; ty++)
    for (let tx = 0; tx < 2; tx++) {
      g.fillStyle = (tx + ty) % 2 ? "#ffffff" : "#f3f6ec";
      g.fillRect(tx * 64, ty * 64, 64, 64);
    }
  for (let i = 0; i < 260; i++) {
    const v = 200 + Math.floor(r() * 55);
    g.fillStyle = `rgba(${v - 40},${v},${v - 70},${0.1 + r() * 0.14})`;
    const x = r() * 128;
    const y = r() * 128;
    g.fillRect(x, y, 1 + r() * 2, 2 + r() * 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** Flowing water: soft bands and sparkle strokes, scrolled along x. */
function waterTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, "#3f8da1");
  grad.addColorStop(0.5, "#2f7e95");
  grad.addColorStop(1, "#3f8da1");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 64);
  const r = seeded(5);
  for (let i = 0; i < 70; i++) {
    g.strokeStyle = `rgba(190,235,240,${0.18 + r() * 0.35})`;
    g.lineWidth = 1 + r() * 1.5;
    const x = r() * 256;
    const y = 6 + r() * 52;
    const w = 8 + r() * 26;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + w / 2, y - 2, x + w, y);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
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
  const grassTex = grassTexture();
  grassTex.repeat.set(W / 2.4, L / 2.4);
  const groundMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: grassTex });
  const groundMesh = new THREE.Mesh(ground, groundMat);
  groundMesh.receiveShadow = true;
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
  const waterTex = waterTexture();
  waterTex.repeat.set(W / 7, 1);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(W, ARENA.riverHalfDepth * 2).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: waterTex }));
  water.position.y = 0.02;
  water.receiveShadow = true;
  group.add(water);
  for (const sz of [-1, 1]) flat(W, 0.25, PAL.dirtDark, 0, sz * (ARENA.riverHalfDepth + 0.08), 0.021);
  // Lane edges: slightly darker worn borders so the dirt roads read as roads.
  for (const sgn of [-1, 1])
    for (const lx of ARENA.laneX)
      for (const ex of [-1, 1]) {
        const z0 = sgn * (ARENA.riverHalfDepth + 0.1);
        const z1 = sgn * (ARENA.outpost.z + 2.2);
        flat(0.14, Math.abs(z1 - z0), PAL.dirtDark, lx + ex * 1.08, (z0 + z1) / 2, 0.0125);
      }

  // Bridges (exactly two).
  for (const lx of ARENA.laneX) {
    const deckLen = ARENA.riverHalfDepth * 2 + 1.4;
    solid(ARENA.bridgeHalfWidth * 2, 0.22, deckLen, PAL.wood, lx, 0.11, 0);
    for (let k = -3; k <= 3; k++) solid(ARENA.bridgeHalfWidth * 2, 0.02, 0.06, PAL.woodDark, lx, 0.23, k * (deckLen / 7));
    for (const sx of [-1, 1]) solid(0.18, 0.35, deckLen, PAL.concrete, lx + sx * (ARENA.bridgeHalfWidth + 0.05), 0.3, 0);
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
  const rockPts: { x: number; z: number; s: number; r: number }[] = [];
  const outside = (x: number, z: number) => Math.abs(x) > ARENA.halfWidth + 0.8 || Math.abs(z) > ARENA.halfLength + 0.8;
  for (let i = 0; i < 900 && treePts.length < 220; i++) {
    const x = (rand() - 0.5) * 36;
    const z = (rand() - 0.5) * 52;
    if (!outside(x, z) || Math.abs(z) < ARENA.riverHalfDepth + 0.6) continue;
    // Denser, larger forest further from the arena edge (frames the battlefield like a diorama).
    const far = Math.max(Math.abs(x) - ARENA.halfWidth, Math.abs(z) - ARENA.halfLength);
    if (far < 1.6 && rand() < 0.45) continue;
    treePts.push({ x, z, s: 0.75 + rand() * 0.55 + Math.min(0.5, far * 0.08) });
  }
  // Clustered rocks: river banks inside margins and edges.
  for (let i = 0; i < 44; i++) {
    const onBank = i < 18;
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
  trees.castShadow = true;
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  group.add(trees, rocks);

  return {
    group,
    structures,
    water,
    waterTex,
    dispose() {
      grassTex.dispose();
      waterTex.dispose();
      groundMat.dispose();
      (water.material as THREE.Material).dispose();
    },
  };
}
