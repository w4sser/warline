/**
 * Asset contracts: the rules in docs/art/GLB_PIPELINE.md and the portrait set, enforced as tests
 * instead of prose. A new asset that breaks the runtime contract fails here, not on a phone.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CARDS } from "@warline/content";

const PUBLIC = join(__dirname, "..", "public");
const manifest = JSON.parse(readFileSync(join(PUBLIC, "models", "manifest.json"), "utf8")) as Record<string, Record<string, Record<string, unknown>>>;
const CARD_IDS = new Set(CARDS.map((c) => c.id));

const ENTRY_KEYS = new Set(["path", "yawDeg", "scale", "material", "status", "targetLength", "brightness", "keepOrigin", "squad", "source", "notes"]);
const ANIM_KEYS = new Set(["path", "height", "brightness", "source"]);
const CLIPS = ["Idle", "Walk", "Fire", "Death"];
/** Triangle budgets (mobile, measured 2026-12-05: largest unit 4.2k, structure 1.6k, prop 0.2k, soldier 1.3k). */
const TRI_BUDGET = { unit: 5000, structure: 3000, prop: 2000, animated: 2000 };
/** One 512² JPEG albedo per asset is ~5–45 KB; anything far bigger is an unscaled or PNG texture. */
const MAX_TEXTURE_BYTES = 150_000;

interface Gltf {
  meshes?: { primitives: { indices?: number; attributes: Record<string, number> }[] }[];
  accessors: { count: number }[];
  images?: { bufferView?: number; mimeType?: string }[];
  bufferViews: { byteLength: number }[];
  animations?: { name?: string }[];
  skins?: unknown[];
  cameras?: unknown[];
  extensionsUsed?: string[];
}

function readGlb(rel: string): Gltf {
  const buf = readFileSync(join(PUBLIC, rel));
  expect(buf.readUInt32LE(0), `${rel}: not a GLB`).toBe(0x46546c67);
  const jsonLen = buf.readUInt32LE(12);
  return JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8")) as Gltf;
}
const triangles = (g: Gltf) =>
  (g.meshes ?? []).reduce((n, m) => n + m.primitives.reduce((k, p) => k + (p.indices !== undefined ? g.accessors[p.indices]!.count : g.accessors[p.attributes.POSITION!]!.count) / 3, 0), 0);

function checkGlb(rel: string, budget: number) {
  expect(existsSync(join(PUBLIC, rel)), `${rel} missing`).toBe(true);
  const g = readGlb(rel);
  expect(triangles(g), `${rel} triangles`).toBeLessThanOrEqual(budget);
  expect(g.cameras ?? [], `${rel} exports cameras`).toEqual([]);
  expect(g.extensionsUsed ?? [], `${rel}: Draco/extension-compressed meshes need a loader we don't ship`).not.toContain("KHR_draco_mesh_compression");
  for (const im of g.images ?? []) {
    if (im.bufferView === undefined) continue;
    expect(g.bufferViews[im.bufferView]!.byteLength, `${rel} texture size`).toBeLessThanOrEqual(MAX_TEXTURE_BYTES);
  }
  return g;
}

describe("model manifest", () => {
  it("only uses known sections and option keys", () => {
    expect(Object.keys(manifest).sort()).toEqual(expect.arrayContaining(["units"]));
    for (const k of Object.keys(manifest)) expect(["version", "note", "units", "structures", "props", "animated"], k).toContain(k);
    for (const sec of ["units", "structures", "props"])
      for (const [id, e] of Object.entries(manifest[sec] ?? {}))
        for (const key of Object.keys(e)) expect(ENTRY_KEYS.has(key), `${sec}.${id}.${key}`).toBe(true);
    for (const [id, e] of Object.entries(manifest.animated ?? {})) for (const key of Object.keys(e)) expect(ANIM_KEYS.has(key), `animated.${id}.${key}`).toBe(true);
  });

  it("unit entries are real card ids; material is lambert or keep", () => {
    for (const [id, e] of Object.entries(manifest.units ?? {})) {
      expect(CARD_IDS.has(id), `units.${id} is not a card`).toBe(true);
      if (e.material !== undefined) expect(["lambert", "keep"]).toContain(e.material);
    }
  });

  it("every GLB exists and fits the mobile budget", () => {
    for (const [sec, budget] of [["units", TRI_BUDGET.unit], ["structures", TRI_BUDGET.structure], ["props", TRI_BUDGET.prop]] as const)
      for (const e of Object.values(manifest[sec] ?? {})) checkGlb(e.path as string, budget);
  });

  it("animated soldiers carry a skin and the four clips; squads point at them", () => {
    for (const [id, e] of Object.entries(manifest.animated ?? {})) {
      const g = checkGlb(e.path as string, TRI_BUDGET.animated);
      expect(g.skins?.length ?? 0, `${id} skin`).toBeGreaterThan(0);
      expect((g.animations ?? []).map((a) => a.name), `${id} clips`).toEqual(expect.arrayContaining(CLIPS));
      expect(typeof e.height === "number" && e.height > 0.3 && e.height < 3, `${id} height`).toBe(true);
    }
    for (const [id, e] of Object.entries(manifest.units ?? {})) {
      const sq = e.squad as { model: string; offsets: [number, number][] } | undefined;
      if (!sq) continue;
      expect(manifest.animated?.[sq.model], `${id} squad model ${sq.model}`).toBeTruthy();
      expect(sq.offsets.length, `${id} squad size`).toBeGreaterThan(0);
    }
  });
});

describe("card portraits", () => {
  it("every card has both portrait sizes", () => {
    for (const c of CARDS)
      for (const s of [256, 512]) expect(existsSync(join(PUBLIC, "cards", "portraits", c.id, `base-${s}.webp`)), `${c.id} base-${s}`).toBe(true);
  });
});
