/**
 * Thin GLB import pipeline (Battle Art Direction v0.1, step 2).
 *
 * Runtime contract for a unit GLB:
 *  - glTF Y-up, unit forward = +Z, origin at ground centre of the footprint.
 *  - Optional nodes named "turret" (yaw pivot), "barrel" (recoil pivot), "rotor" (spin pivot).
 *  - Any authoring scale: the model is fitted so its Z length matches the greybox
 *    match-LOD length, keeping on-screen size, ring and targeting identical.
 *
 * Presentation only: a missing or broken asset silently keeps the greybox model.
 * Manifest lives at public/models/manifest.json; `?greybox` disables all GLBs.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export interface ModelManifestEntry {
  /** Path relative to the app base, e.g. "models/strv121/strv121.glb". */
  path: string;
  /** Extra yaw (degrees) if the authoring forward is not +Z. */
  yawDeg?: number;
  /** Multiplier applied after length fitting (default 1). */
  scale?: number;
  /** "lambert" (default, matte + cheaper) or "keep" to use the GLB materials as authored. */
  material?: "lambert" | "keep";
  status?: string;
  /** Fit length (metres along Z) overriding the greybox length — e.g. a bridge span. */
  targetLength?: number;
  /** Multiplies the material colour (lifts dark AI albedos without re-baking). */
  brightness?: number;
  /** Keep the authored vertical origin (e.g. bridge deck height) instead of grounding the model. */
  keepOrigin?: boolean;
}

export interface UnitAsset {
  template: THREE.Object3D;
  /** Hit-flash variant for every material in the template. */
  flash: Map<THREE.Material, THREE.Material>;
  triangles: number;
  meshes: number;
}

const assets = new Map<string, UnitAsset>();
const failed = new Map<string, string>();
let loading: Promise<void> | null = null;

export function unitAsset(cardId: string): UnitAsset | undefined {
  return assets.get(cardId);
}

export function assetReport() {
  return {
    loaded: [...assets.entries()].map(([id, a]) => ({ id, triangles: a.triangles, meshes: a.meshes })),
    failed: Object.fromEntries(failed),
  };
}

function toLambert(m: THREE.Material): THREE.Material {
  const s = m as THREE.MeshStandardMaterial;
  if (!(s as { isMeshStandardMaterial?: boolean }).isMeshStandardMaterial) return m;
  const l = new THREE.MeshLambertMaterial({
    name: s.name,
    color: s.color,
    map: s.map,
    vertexColors: s.vertexColors,
    transparent: s.transparent,
    opacity: s.opacity,
    alphaTest: s.alphaTest,
    side: s.side,
    emissive: s.emissive,
    emissiveMap: s.emissiveMap,
    aoMap: s.aoMap,
  });
  s.dispose();
  return l;
}

/** Fit, orient and prepare a loaded scene. `greyboxLength` is the Z extent of the greybox model. */
export function prepareTemplate(scene: THREE.Object3D, entry: ModelManifestEntry, greyboxLength: number): UnitAsset {
  const root = new THREE.Group();
  const inner = new THREE.Group();
  inner.add(scene);
  inner.rotation.y = THREE.MathUtils.degToRad(entry.yawDeg ?? 0);
  root.add(inner);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const len = Math.max(size.z, 1e-6);
  const k = ((entry.targetLength ?? greyboxLength) / len) * (entry.scale ?? 1);
  inner.scale.setScalar(k);
  root.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(root);
  const c = b2.getCenter(new THREE.Vector3());
  // Origin at ground centre of the footprint.
  inner.position.set(-c.x, entry.keepOrigin ? 0 : -b2.min.y, -c.z);

  const flash = new Map<THREE.Material, THREE.Material>();
  let triangles = 0;
  let meshes = 0;
  const swap = new Map<THREE.Material, THREE.Material>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshes++;
    const g = mesh.geometry;
    triangles += (g.index ? g.index.count : g.attributes.position!.count) / 3;
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const out = mats.map((m) => {
      if (entry.material === "keep") return m;
      let r = swap.get(m);
      if (!r) swap.set(m, (r = toLambert(m)));
      return r;
    });
    if (entry.brightness && entry.brightness !== 1)
      for (const m of out) {
        const c = (m as THREE.MeshLambertMaterial).color;
        if (c && !m.userData.brightened) {
          c.multiplyScalar(entry.brightness);
          m.userData.brightened = true;
        }
      }
    mesh.material = Array.isArray(mesh.material) ? out : out[0]!;
    for (const m of out) {
      if (flash.has(m)) continue;
      const f = m.clone() as THREE.MeshLambertMaterial;
      if (f.emissive) {
        f.emissive = new THREE.Color(0xffffff);
        f.emissiveIntensity = 0.55;
      }
      flash.set(m, f);
    }
  });
  return { template: root, flash, triangles: Math.round(triangles), meshes };
}

/** Load every manifest entry once. Resolves even if some (or all) assets fail. */
export function loadUnitAssets(greyboxLength: (cardId: string) => number): Promise<void> {
  if (loading) return loading;
  const params = new URLSearchParams(location.search);
  if (params.has("greybox")) return (loading = Promise.resolve());
  const base = document.baseURI;
  loading = (async () => {
    let manifest: Record<string, ModelManifestEntry> = {};
    try {
      const r = await fetch(new URL("models/manifest.json", base));
      if (r.ok) {
        const j = await r.json();
        manifest = { ...(j.units ?? {}) };
        // Structures share the pipeline under a "structure:" key prefix.
        for (const [k, v] of Object.entries(j.structures ?? {})) manifest[`structure:${k}`] = v as ModelManifestEntry;
        for (const [k, v] of Object.entries(j.props ?? {})) manifest[`prop:${k}`] = v as ModelManifestEntry;
      }
    } catch {
      /* no manifest: greybox only */
    }
    const loader = new GLTFLoader();
    await Promise.all(
      Object.entries(manifest).map(async ([cardId, entry]) => {
        try {
          const gltf = await loader.loadAsync(new URL(entry.path, base).href);
          assets.set(cardId, prepareTemplate(gltf.scene, entry, greyboxLength(cardId)));
        } catch (err) {
          failed.set(cardId, String((err as Error)?.message ?? err));
          console.warn(`[assets] ${cardId}: falling back to greybox`, err);
        }
      }),
    );
  })();
  return loading;
}

/** Instance of a template: shares geometry/materials (never disposed per unit). */
export function instantiate(a: UnitAsset): { model: THREE.Object3D; meshes: THREE.Mesh[]; turret?: THREE.Object3D; barrel?: THREE.Object3D; rotor?: THREE.Object3D } {
  const model = a.template.clone(true);
  const meshes: THREE.Mesh[] = [];
  let turret: THREE.Object3D | undefined;
  let barrel: THREE.Object3D | undefined;
  let rotor: THREE.Object3D | undefined;
  model.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      meshes.push(o as THREE.Mesh);
      o.userData.baseMaterial = (o as THREE.Mesh).material;
    }
    const n = o.name.toLowerCase();
    if (!turret && n.startsWith("turret")) turret = o;
    else if (!barrel && n.startsWith("barrel")) barrel = o;
    else if (!rotor && n.startsWith("rotor")) rotor = o;
  });
  return { model, meshes, turret, barrel, rotor };
}

/** Single-mesh asset flattened for instancing: geometry in fitted template space + its material. */
export function flattenAsset(a: UnitAsset): { geometry: THREE.BufferGeometry; material: THREE.Material } | null {
  a.template.updateMatrixWorld(true);
  let out: { geometry: THREE.BufferGeometry; material: THREE.Material } | null = null;
  a.template.traverse((o) => {
    const m = o as THREE.Mesh;
    if (out || !m.isMesh) return;
    out = { geometry: m.geometry.clone().applyMatrix4(m.matrixWorld), material: Array.isArray(m.material) ? m.material[0]! : m.material };
  });
  return out;
}
