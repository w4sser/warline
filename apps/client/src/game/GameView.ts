/**
 * Three.js presentation of authoritative state. Never owns gameplay: it only renders
 * server-derived public state (interpolated) plus local, provisional input feedback.
 */
import * as THREE from "three";
import { ARENA, CARD_BALANCE, getCard } from "@warline/content";
import { buildArena, type ArenaHandles } from "./arena.ts";
import { UNIT_MODELS, chevron, conifer, rock, rotorDisc, sandbagRing, teamRing } from "./models.ts";
import { instantiate, instantiateAnimated, loadUnitAssets, squadFor, unitAsset } from "./assets.ts";
import { TEAM_COLOR } from "./palette.ts";
import { FrameStats } from "./perf.ts";
import { ParticleFx } from "./fx.ts";

export interface RenderEntity {
  id: number;
  owner: number;
  cardId: string;
  x: number;
  z: number;
  heading: number;
  hp: number;
  maxHp: number;
  state: string;
  tx: number;
  tz: number;
  stateEndTick: number;
  shotTick?: number;
  aimX?: number;
  aimZ?: number;
}

interface Fx {
  mesh: THREE.Mesh;
  t0: number;
  dur: number;
  kind: "tracer" | "flash" | "boom" | "smoke";
}

interface Sample {
  t: number;
  x: number;
  z: number;
  h: number;
}

interface UnitVisual {
  data: RenderEntity;
  samples: Sample[];
  root: THREE.Group;
  body: THREE.Mesh | null;
  rotor: THREE.Mesh | null;
  ring: THREE.Mesh;
  marker: THREE.Mesh;
  zone: THREE.Mesh | null;
  route: THREE.Line | null;
  altitude: number;
  footprint: number;
  bornAt: number;
  rx: number;
  rz: number;
  /** Presentation-only feel timers. */
  hitAt: number;
  recoilAt: number;
  lastDust: number;
  lastSmoke: number;
  px: number;
  pz: number;
  /** Imported GLB presentation (greybox body is hidden but kept for wrecks/fallback). */
  model: { meshes: THREE.Mesh[]; flash: Map<THREE.Material, THREE.Material>; barrel?: THREE.Object3D; barrelZ: number; barrelKick: number; rotor?: THREE.Object3D; turret?: THREE.Object3D; turretBase: number; innerYaw: number } | null;
  /** Last time this unit fired, for turret tracking. */
  aimAt: number;
  hoverY?: number;
  /** Animated infantry squad (skinned soldiers), when an animated asset is loaded for this card. */
  squad?: Squad;
}

interface Soldier {
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction | undefined>;
  cur: string;
  dead: boolean;
}
interface Squad {
  group: THREE.Group;
  soldiers: Soldier[];
}

function playClip(s: Soldier, name: string, fade = 0.2) {
  if (s.cur === name) return;
  const next = s.actions[name];
  if (!next) return;
  const prev = s.actions[s.cur];
  next.reset();
  if (name === "Death") {
    next.setLoop(THREE.LoopOnce, 1);
    next.clampWhenFinished = true;
  }
  next.play();
  if (prev) prev.crossFadeTo(next, fade, false);
  s.cur = name;
}

interface Wreck {
  mesh: THREE.Mesh;
  t0: number;
  lastSmoke: number;
}

export interface ViewLayout {
  /** Fraction of viewport height covered by the top HUD. */
  top: number;
  /** Fraction of viewport height covered by the bottom card area. */
  bottom: number;
}

const INTERP_DELAY_MS = 110;
/** Brief: start at 70–80° downward; validate on real phones. */
const PITCH_DEG = 70;
/** Ground rectangle that must always be visible (arena + small margin), metres. */
const VIEW_W = ARENA.halfWidth * 2 + 1.2;
const VIEW_L = ARENA.halfLength * 2 + 1.0;
const MAX_BARS = 160;
const MAX_SHADOWS = 160;

export class GameView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  readonly stats = new FrameStats();
  private readonly material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  /** Brief white hit flash (presentation feedback on damage). */
  private disposed = false;
  private readonly hiddenMaterial = new THREE.MeshBasicMaterial({ visible: false });
  private readonly flashMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0xffffff, emissiveIntensity: 0.55 });
  /** Burnt-out wrecks left briefly where a unit was destroyed. */
  private readonly wreckMaterial = new THREE.MeshLambertMaterial({ color: 0x2f2d2a, flatShading: true });
  private readonly sun = new THREE.DirectionalLight(0xffe8c4, 3.0);
  private pfx: ParticleFx;
  private wrecks: Wreck[] = [];
  /** Squads whose unit is gone, finishing their death animations. */
  private dying: { squad: Squad; t0: number }[] = [];
  private destroyedIds = new Set<number>();
  private lastRemoved = new Map<number, { geo: THREE.BufferGeometry; x: number; z: number; h: number; y: number; t: number; cardId: string }>();
  private lastFrame = 0;
  private clearing = false;
  private arena: ArenaHandles | null = null;
  private units = new Map<number, UnitVisual>();
  private structureHp = new Map<string, { hp: number; max: number }>();
  private ruins = new Map<string, THREE.Group>();

  /** Imported structure models per structure id (turret for tracking). */
  private structModels = new Map<string, { intact: THREE.Object3D; damaged?: THREE.Object3D; isDamaged: boolean; turret?: THREE.Object3D; turretBase: number; innerYaw: number; aimAt: number; aimX: number; aimZ: number; lastSmoke: number }>();

  /** Swap greybox towers for imported GLBs where available; keep a team-coloured ground frame for readability. */
  private attachStructureModels() {
    if (!this.arena) return;
    for (const [id, mesh] of this.arena.structures) {
      if (this.structModels.has(id)) continue;
      const kind = id.endsWith("hq") ? "hq" : "outpost";
      const a = unitAsset(`structure:${kind}`);
      if (!a) continue;
      const inst = instantiate(a);
      mesh.material = this.hiddenMaterial;
      mesh.add(inst.model);
      // Damaged presentation (below 50 % HP), pre-instantiated and hidden.
      const dmgAsset = unitAsset(`structure:${kind}_damaged`);
      const damaged = dmgAsset ? instantiate(dmgAsset).model : undefined;
      if (damaged) {
        damaged.visible = false;
        mesh.add(damaged);
      }
      const half = kind === "hq" ? ARENA.hq.halfSize : ARENA.outpost.halfSize;
      const owner = id.startsWith("s0") ? 0 : 1;
      const frame = new THREE.Mesh(
        new THREE.RingGeometry(half * 1.02, half * 1.16, 4, 1).rotateZ(Math.PI / 4).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: this.teamColor(owner), transparent: true, opacity: 0.85, depthWrite: false }),
      );
      frame.position.y = 0.03;
      frame.scale.setScalar(Math.SQRT2);
      mesh.add(frame);
      this.structModels.set(id, { intact: inst.model, damaged, isDamaged: false, turret: inst.turret, turretBase: inst.turret?.rotation.y ?? 0, innerYaw: inst.model.children[0]?.rotation.y ?? 0, aimAt: -1e9, aimX: 0, aimZ: 0, lastSmoke: 0 });
    }
  }

  /** Low debris pile: scorch decal + a few tumbled concrete blocks (deterministic layout). */
  private makeRuin(half: number, kind: "hq" | "outpost" = "outpost"): THREE.Group {
    const g = new THREE.Group();
    // HQ has no razed model yet: reuse the outpost foundation, scaled to the HQ footprint.
    const ruin = unitAsset(`structure:${kind}_ruin`) ?? unitAsset("structure:outpost_ruin");
    if (ruin) {
      // The razed model carries its own debris/scorch in the texture: no extra decal rings.
      const m = instantiate(ruin).model;
      if (!unitAsset(`structure:${kind}_ruin`)) m.scale.setScalar(half / ARENA.outpost.halfSize);
      g.add(m);
      return g;
    }
    const scorch = new THREE.Mesh(new THREE.CircleGeometry(half * 1.35, 20), new THREE.MeshBasicMaterial({ color: 0x2a2622, transparent: true, opacity: 0.55, depthWrite: false }));
    scorch.rotation.x = -Math.PI / 2;
    scorch.position.y = 0.02;
    g.add(scorch);
    const mat = new THREE.MeshLambertMaterial({ color: 0x8d8a82 });
    const dark = new THREE.MeshLambertMaterial({ color: 0x6b6862 });
    for (let i = 0; i < 9; i++) {
      const a = i * 2.39996;
      const r = half * (0.25 + 0.7 * ((i * 37) % 10) / 10);
      const sz = half * (0.28 + ((i * 53) % 7) / 18);
      const b = new THREE.Mesh(new THREE.BoxGeometry(sz, sz * 0.5, sz * 0.8), i % 3 ? mat : dark);
      b.position.set(Math.cos(a) * r, sz * 0.22, Math.sin(a) * r);
      b.rotation.set(((i * 17) % 5) * 0.12, a, ((i * 29) % 5) * 0.1);
      g.add(b);
    }
    return g;
  }
  private geoCache = new Map<string, THREE.BufferGeometry>();
  private bars: { bg: THREE.InstancedMesh; fill: THREE.InstancedMesh };
  private shadows: THREE.InstancedMesh;
  private preview: THREE.Group;
  private previewRing: THREE.Mesh;
  private previewGhost: THREE.Mesh | null = null;
  private previewCard: string | null = null;
  private pending = new Map<string, THREE.Mesh>();
  private puffs: { mesh: THREE.Mesh; t0: number }[] = [];
  private fx: Fx[] = [];
  private fxGeo = {
    tracer: new THREE.BoxGeometry(1, 1, 1),
    ball: new THREE.IcosahedronGeometry(1, 1),
  };
  private zoneGroup = new THREE.Group();
  private zones: { river: THREE.Mesh[]; own: THREE.Mesh; enemy: THREE.Mesh; fwd: [THREE.Mesh, THREE.Mesh]; forbid: [THREE.Mesh, THREE.Mesh]; forbidBack: [THREE.Mesh, THREE.Mesh] } | null = null;
  private structureState = new Map<string, { shotTick: number; dead: boolean }>();
  private raf = 0;
  private running = false;
  private localSlot: 0 | 1 = 0;
  private layout: ViewLayout = { top: 0.08, bottom: 0.19 };
  private serverTick = 0;
  private serverTickAt = 0;
  private tickRate = 20;
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private tmpM = new THREE.Matrix4();
  private tmpV = new THREE.Vector3();
  private tmpQ = new THREE.Quaternion();
  private tmpS = new THREE.Vector3();
  private tmpC = new THREE.Color();
  private resizeObserver: ResizeObserver;
  contextLost = false;
  onContextChange: ((lost: boolean) => void) | null = null;

  constructor(readonly canvas: HTMLCanvasElement, opts: { localSlot: 0 | 1; layout?: ViewLayout; pixelRatioCap?: number }) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.pixelRatioCap ?? 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Neutral tone mapping keeps the stylised saturation while taming highlights.
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(0x4f6b38);
    if (opts.layout) this.layout = opts.layout;
    this.localSlot = opts.localSlot;

    // Warm low-ish key light with real soft shadows + cool sky / green bounce fill (V01 look).
    this.scene.add(new THREE.HemisphereLight(0xdfeefb, 0x6d7d4a, 1.9));
    const sun = this.sun;
    sun.castShadow = true;
    const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
    sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
    const sc = sun.shadow.camera;
    sc.left = -15;
    sc.right = 15;
    sc.top = 22;
    sc.bottom = -22;
    sc.near = 1;
    sc.far = 70;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3;
    this.scene.add(sun, sun.target);
    this.pfx = new ParticleFx(this.scene);

    const barGeo = new THREE.PlaneGeometry(1, 1);
    this.bars = {
      bg: new THREE.InstancedMesh(barGeo, new THREE.MeshBasicMaterial({ color: 0x1b1f22, depthTest: false, transparent: true, opacity: 0.85 }), MAX_BARS),
      // Both bar layers are transparent so renderOrder (bg 10, fill 11) is honoured within one list.
      fill: new THREE.InstancedMesh(barGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: 1 }), MAX_BARS),
    };
    for (const b of [this.bars.bg, this.bars.fill]) {
      b.renderOrder = 10;
      b.frustumCulled = false;
      b.count = 0;
      this.scene.add(b);
    }
    this.bars.fill.renderOrder = 11;
    this.bars.fill.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BARS * 3), 3);

    const shadowGeo = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
    this.shadows = new THREE.InstancedMesh(shadowGeo, new THREE.MeshBasicMaterial({ color: 0x1d2414, transparent: true, opacity: 0.22, depthWrite: false }), MAX_SHADOWS);
    this.shadows.frustumCulled = false;
    this.shadows.count = 0;
    this.shadows.renderOrder = 1;
    this.scene.add(this.shadows);

    this.preview = new THREE.Group();
    this.previewRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.05, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }));
    this.previewRing.position.y = 0.05;
    this.preview.add(this.previewRing);
    this.preview.visible = false;
    this.scene.add(this.preview);

    this.rebuildArena();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();

    canvas.addEventListener("webglcontextlost", this.onLost);
    canvas.addEventListener("webglcontextrestored", this.onRestored);
  }

  private onLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    this.onContextChange?.(true);
  };
  private onRestored = () => {
    this.contextLost = false;
    this.onContextChange?.(false);
  };

  setLocalSlot(slot: 0 | 1) {
    if (slot === this.localSlot && this.arena) return;
    this.localSlot = slot;
    this.rebuildArena();
    for (const u of this.units.values()) this.restyleUnit(u);
    this.resize();
  }

  setLayout(layout: ViewLayout) {
    this.layout = layout;
    this.resize();
  }

  setServerTick(tick: number, tickRate: number) {
    this.serverTick = tick;
    this.serverTickAt = performance.now();
    this.tickRate = tickRate;
  }

  private estServerTick(): number {
    return this.serverTick + ((performance.now() - this.serverTickAt) / 1000) * this.tickRate;
  }

  private rebuildArena() {
    if (this.arena) {
      this.arena.dispose();
      this.scene.remove(this.arena.group);
      this.arena.group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
    }
    this.arena = buildArena(this.material, this.localSlot);
    void loadUnitAssets((id) => {
      // Structures fit to their gameplay footprint (slightly larger than the collision square).
      if (id.startsWith("structure:")) return 2 * (id.includes("hq") ? ARENA.hq.halfSize : ARENA.outpost.halfSize) * 1.08;
      if (id === "prop:tree" || id === "prop:spruce" || id === "prop:rock") {
        const g = id === "prop:rock" ? rock() : conifer();
        g.computeBoundingBox();
        const len = g.boundingBox ? g.boundingBox.max.z - g.boundingBox.min.z : 1;
        g.dispose();
        return id === "prop:rock" ? len : len * 1.1;
      }
      const g = this.geometryFor(id);
      g.computeBoundingBox();
      return g.boundingBox ? g.boundingBox.max.z - g.boundingBox.min.z : 1;
    }).then(() => {
      if (this.disposed) return;
      for (const u of this.units.values()) this.attachModel(u);
      this.attachStructureModels();
      this.arena?.applyProps(unitAsset);
    });
    this.scene.add(this.arena.group);
  }

  /** Camera: fixed near-top-down orthographic, own side at the bottom, no pan/zoom/shake. */
  resize() {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    const pitch = THREE.MathUtils.degToRad(PITCH_DEG);
    const bandH = h * (1 - this.layout.top - this.layout.bottom);
    // World units per pixel: fit the arena width and its foreshortened length into the battlefield band.
    const needH = VIEW_L * Math.sin(pitch) + 1.6 * Math.cos(pitch);
    const upp = Math.max(needH / bandH, VIEW_W / w);
    const centerFromTop = h * this.layout.top + bandH / 2;
    this.camera.left = (-w / 2) * upp;
    this.camera.right = (w / 2) * upp;
    this.camera.top = centerFromTop * upp;
    this.camera.bottom = -(h - centerFromTop) * upp;
    const dist = 60;
    const back = this.localSlot === 0 ? -1 : 1;
    this.camera.position.set(0, Math.sin(pitch) * dist, back * Math.cos(pitch) * dist);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
    // The sun is placed relative to the viewer so both players see identical lighting
    // (upper-left key, shadows falling toward lower-right on screen).
    this.sun.position.set(-back * 9, 22, -back * 12);
    this.sun.target.position.set(0, 0, 0);
    this.sun.target.updateMatrixWorld();
  }

  /** Pointer -> canonical arena coordinates (camera is rotated per slot, coordinates never are). */
  screenToWorld(clientX: number, clientY: number): { x: number; z: number } | null {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this.tmpV);
    return hit ? { x: hit.x, z: hit.z } : null;
  }

  /** Canonical arena point -> client pixel coordinates (tests, tutorials, UI anchoring). */
  worldToScreen(x: number, z: number, y = 0): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }

  private geometryFor(cardId: string): THREE.BufferGeometry {
    let g = this.geoCache.get(cardId);
    if (!g) {
      const spec = UNIT_MODELS[cardId];
      g = spec?.geometry() ?? new THREE.BoxGeometry(1, 1, 1);
      if (spec?.scale && spec.scale !== 1) g.scale(spec.scale, spec.scale, spec.scale);
      this.geoCache.set(cardId, g);
    }
    return g;
  }

  private teamColor(owner: number) {
    return TEAM_COLOR[owner === this.localSlot ? 0 : 1];
  }

  upsertEntity(e: RenderEntity, now = performance.now()) {
    let u = this.units.get(e.id);
    if (!u) {
      u = this.createUnit(e, now);
      this.units.set(e.id, u);
      this.spawnPuff(e.x, e.z, this.teamColor(e.owner));
    }
    const prevState = u.data.state;
    if (e.hp < u.data.hp) u.hitAt = now;
    if (e.shotTick && e.shotTick !== u.data.shotTick && e.aimX !== undefined && e.aimZ !== undefined) {
      // Strb 90: a shot beyond gun range is its RBS 17 missile.
      const missile = e.cardId === "strb90" && Math.hypot(e.aimX - e.x, e.aimZ! - e.z) > 4.2;
      const heavy = missile || e.cardId === "antiarmor" || e.cardId === "strv121" || e.cardId === "strf9040" || e.cardId === "tiger2";
      u.recoilAt = now;
      u.aimAt = now;
      this.spawnShot(u.rx, (UNIT_MODELS[e.cardId]?.altitude ?? 0) + 0.6, u.rz, e.aimX, e.aimZ!, heavy ? 0.12 : 0.06, heavy ? 0xffd27a : 0xfff1b0);
    }
    u.data = { ...e };
    const last = u.samples[u.samples.length - 1];
    if (!last || last.x !== e.x || last.z !== e.z || last.h !== e.heading) {
      // A unit that was stationary gets an anchor sample so motion doesn't interpolate across the idle gap.
      if (last && now - last.t > 200) u.samples.push({ t: now - 50, x: last.x, z: last.z, h: last.h });
      u.samples.push({ t: now, x: e.x, z: e.z, h: e.heading });
      if (u.samples.length > 8) u.samples.shift();
    }
    if (prevState !== e.state) this.restyleUnit(u);
  }

  /** A `destroyed` event for this unit: explode + leave a wreck (whether removal came first or not). */
  markDestroyed(id: number, x: number, z: number, cardId: string) {
    const big = cardId === "strv121" || cardId === "hind" || cardId === "gepard" || cardId === "strf9040" || cardId === "tiger2";
    this.pfx.explosion(x, z, big ? 1.3 : 0.9);
    const gone = this.lastRemoved.get(id);
    if (gone) {
      this.addWreck(gone.geo, gone.x, gone.z, gone.h, gone.y, gone.cardId);
      this.lastRemoved.delete(id);
    } else if (this.units.has(id)) this.destroyedIds.add(id);
  }

  private addWreck(geo: THREE.BufferGeometry, x: number, z: number, h: number, y: number, cardId: string) {
    const card = getCard(cardId);
    if (!card || (card.kind !== "ground" && card.kind !== "helicopter" && card.kind !== "emplacement")) return;
    if (card.unitClass === "infantry") return; // infantry leaves no wreck, just smoke
    if (this.wrecks.length >= 12) this.removeWreck(this.wrecks[0]!);
    const mesh = new THREE.Mesh(geo, this.wreckMaterial);
    mesh.position.set(x, card.kind === "helicopter" ? 0.05 : Math.min(y, 0.02), z);
    mesh.rotation.set(card.kind === "helicopter" ? 0.25 : 0, h + (card.kind === "helicopter" ? 0.6 : 0), card.kind === "helicopter" ? 0.3 : 0);
    mesh.scale.set(1, card.kind === "helicopter" ? 0.6 : 0.85, 1);
    mesh.castShadow = true;
    this.scene.add(mesh);
    this.wrecks.push({ mesh, t0: performance.now(), lastSmoke: 0 });
  }

  private removeWreck(w: Wreck) {
    this.scene.remove(w.mesh);
    this.wrecks.splice(this.wrecks.indexOf(w), 1);
  }

  removeEntity(id: number) {
    const u = this.units.get(id);
    if (!u) return;
    if (u.body && !this.clearing) {
      const geo = this.geometryFor(u.data.cardId);
      if (this.destroyedIds.delete(id)) this.addWreck(geo, u.rx, u.rz, u.body.rotation.y, u.body.position.y, u.data.cardId);
      else this.lastRemoved.set(id, { geo, x: u.rx, z: u.rz, h: u.body.rotation.y, y: u.body.position.y, t: performance.now(), cardId: u.data.cardId });
    }
    if (u.squad && !this.clearing) {
      const g = u.squad.group;
      g.updateMatrixWorld(true);
      g.matrixWorld.decompose(g.position, g.quaternion, g.scale);
      this.scene.add(g);
      for (const s of u.squad.soldiers) playClip(s, "Death", 0.1);
      this.dying.push({ squad: u.squad, t0: performance.now() });
    }
    this.removeEntityExtras(u);
    for (const extra of [u.zone, u.route]) {
      if (!extra) continue;
      extra.geometry.dispose();
      (extra.material as THREE.Material).dispose();
    }
    this.scene.remove(u.root);
    u.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.material && (m as THREE.Mesh).userData.ownMaterial) (m.material as THREE.Material).dispose();
      if (m.userData.ownGeometry) m.geometry.dispose();
    });
    this.units.delete(id);
  }

  clearEntities() {
    this.clearing = true;
    for (const id of [...this.units.keys()]) this.removeEntity(id);
    for (const w of [...this.wrecks]) this.removeWreck(w);
    for (const d of this.dying) this.scene.remove(d.squad.group);
    this.dying = [];
    this.lastRemoved.clear();
    this.destroyedIds.clear();
    this.clearing = false;
  }

  setStructureHp(id: string, hp: number, max: number, shotTick = 0, aimX = 0, aimZ = 0) {
    this.structureHp.set(id, { hp, max });
    const mesh = this.arena?.structures.get(id);
    const prev = this.structureState.get(id) ?? { shotTick: 0, dead: false };
    if (mesh && shotTick && shotTick !== prev.shotTick) {
      const sm = this.structModels.get(id);
      if (sm) Object.assign(sm, { aimAt: performance.now(), aimX, aimZ });
      this.spawnShot(mesh.position.x, id.endsWith("hq") ? 2.4 : 1.8, mesh.position.z, aimX, aimZ, 0.07, 0xfff1b0);
    }
    const dead = hp <= 0;
    if (mesh && dead !== prev.dead) {
      // Destroyed structure (CR-style): the tower is gone, leaving a low debris pile and scorch mark.
      mesh.visible = !dead;
      let pile = this.ruins.get(id);
      if (dead && !pile) {
        pile = this.makeRuin(id.endsWith("hq") ? 1.7 : 1.15, id.endsWith("hq") ? "hq" : "outpost");
        pile.position.set(mesh.position.x, 0, mesh.position.z);
        pile.rotation.y = mesh.rotation.y;
        this.scene.add(pile);
        this.ruins.set(id, pile);
      }
      if (pile) pile.visible = dead;
      if (dead) {
        // Towers leave their own razed model; no extra scorch decals (they read as odd rings).
        this.spawnBoom(mesh.position.x, mesh.position.z, 2.4, false);
        this.spawnBoom(mesh.position.x + 0.7, mesh.position.z - 0.5, 1.6, false);
        this.spawnBoom(mesh.position.x - 0.6, mesh.position.z + 0.6, 1.6, false);
      }
    }
    this.structureState.set(id, { shotTick, dead });
  }

  private acquireFx(kind: Fx["kind"]): Fx | null {
    let f = this.fx.find((x) => !x.mesh.visible && x.kind === kind);
    if (!f) {
      // Per-kind caps so a long firefight can never starve destruction bursts.
      const cap = kind === "tracer" ? 40 : kind === "flash" ? 60 : 16;
      if (this.fx.filter((x) => x.kind === kind).length >= cap) return null;
      const geo = kind === "tracer" ? this.fxGeo.tracer : this.fxGeo.ball;
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
      f = { mesh: new THREE.Mesh(geo, mat), t0: 0, dur: 100, kind };
      f.mesh.renderOrder = 6;
      this.scene.add(f.mesh);
      this.fx.push(f);
    }
    f.mesh.visible = true;
    f.t0 = performance.now();
    return f;
  }

  /** Short readable tracer + muzzle flash. Presentation only. */
  spawnShot(x: number, y: number, z: number, tx: number, tz: number, width: number, color: number) {
    const tr = this.acquireFx("tracer");
    if (tr) {
      const from = new THREE.Vector3(x, y, z);
      const to = new THREE.Vector3(tx, 0.5, tz);
      const len = from.distanceTo(to);
      tr.mesh.position.copy(from).lerp(to, 0.5);
      tr.mesh.scale.set(width, width, Math.max(0.01, len));
      tr.mesh.lookAt(to);
      (tr.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
      tr.dur = 110;
    }
    // Muzzle flash (bigger for heavy guns) and a small impact flash + puff at the target.
    const heavy = width >= 0.1;
    this.pfx.flash(x, y, z, heavy ? 0.9 : 0.5, 0xffe08a, heavy ? 100 : 70);
    this.pfx.flash(tx, 0.45, tz, heavy ? 0.7 : 0.35, 0xffb060, 110);
    if (heavy) this.pfx.smoke(x, y, z, 0.5, 0xe2ded6, 600, 0.4);
    if (heavy) this.pfx.dust(tx, tz, 0.6, 0x9b8f78);
  }

  /** Compact destruction burst: orange flash then a grey smoke puff. */
  spawnBoom(x: number, z: number, size = 1, scorch = true) {
    this.pfx.explosion(x, z, size, scorch);
  }

  /** Deployment-area overlay while placing a card (own band, enemy band, forward lanes). */
  showDeployZones(mode: "own" | "enemy" | "any" | "river" | null, forwardLanes: readonly boolean[] = [false, false]) {
    if (!this.zones) {
      const mk = (w: number, d: number, x: number, z: number, color = 0xffffff, opacity = 0.13) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
        m.position.set(x, 0.05, z);
        m.renderOrder = 3;
        this.zoneGroup.add(m);
        return m;
      };
      const D = ARENA.deploy;
      const band = D.maxAbsZ - D.minAbsZ;
      // Built for slot 0 orientation; flipped by group rotation for slot 1.
      // River craft: the channel between and beyond the bridges.
      const rz = ARENA.riverHalfDepth - 0.3;
      const bx = ARENA.laneX[1] - ARENA.bridgeHalfWidth - 0.4;
      const ox = ARENA.laneX[1] + ARENA.bridgeHalfWidth + 0.4;
      const ex = ARENA.halfWidth - 0.8;
      this.zones = {
        river: [mk(bx * 2, rz * 2, 0, 0, 0x7fd0ff, 0.28), mk(ex - ox, rz * 2, -(ox + ex) / 2, 0, 0x7fd0ff, 0.28), mk(ex - ox, rz * 2, (ox + ex) / 2, 0, 0x7fd0ff, 0.28)],
        own: mk(D.maxAbsX * 2, band, 0, -(D.minAbsZ + band / 2)),
        enemy: mk(D.maxAbsX * 2, D.maxAbsZ - ARENA.riverHalfDepth, 0, (ARENA.riverHalfDepth + D.maxAbsZ) / 2),
        fwd: [
          mk(D.maxAbsX - 1, ARENA.outpost.z - D.minAbsZ, -(1 + (D.maxAbsX - 1) / 2), (D.minAbsZ + ARENA.outpost.z) / 2),
          mk(D.maxAbsX - 1, ARENA.outpost.z - D.minAbsZ, 1 + (D.maxAbsX - 1) / 2, (D.minAbsZ + ARENA.outpost.z) / 2),
        ],
        // CR-style red "no deploy" area over the enemy half (per side, so an opened lane shows clear).
        forbid: [
          mk(ARENA.halfWidth, ARENA.halfLength - ARENA.riverHalfDepth, -ARENA.halfWidth / 2, (ARENA.riverHalfDepth + ARENA.halfLength) / 2, 0xff3b30, 0.2),
          mk(ARENA.halfWidth, ARENA.halfLength - ARENA.riverHalfDepth, ARENA.halfWidth / 2, (ARENA.riverHalfDepth + ARENA.halfLength) / 2, 0xff3b30, 0.2),
        ],
        // Opened lane: the part of the enemy half behind the fallen tower stays red, the rest is open.
        forbidBack: [
          mk(ARENA.halfWidth, ARENA.halfLength - ARENA.outpost.z, -ARENA.halfWidth / 2, (ARENA.outpost.z + ARENA.halfLength) / 2, 0xff3b30, 0.2),
          mk(ARENA.halfWidth, ARENA.halfLength - ARENA.outpost.z, ARENA.halfWidth / 2, (ARENA.outpost.z + ARENA.halfLength) / 2, 0xff3b30, 0.2),
        ],
      };
      this.scene.add(this.zoneGroup);
    }
    this.zoneGroup.rotation.y = this.localSlot === 0 ? 0 : Math.PI;
    const z = this.zones;
    for (const r of z.river) {
      r.visible = mode === "river";
      r.position.y = 0.05 - 0.22; // over the recessed water surface
    }
    z.own.visible = mode === "own" || mode === "any";
    z.enemy.visible = mode === "enemy" || mode === "any";
    // Forward lanes are given in canonical lane indices; the group rotation flips x for slot 1,
    // so map canonical lane -> local mesh index.
    const map = (lane: number) => (this.localSlot === 0 ? lane : 1 - lane);
    z.fwd[map(0)]!.visible = mode === "own" && !!forwardLanes[0];
    z.fwd[map(1)]!.visible = mode === "own" && !!forwardLanes[1];
    for (const lane of [0, 1]) {
      z.forbid[map(lane)]!.visible = mode === "own" && !forwardLanes[lane];
      z.forbidBack[map(lane)]!.visible = mode === "own" && !!forwardLanes[lane];
    }
  }

  /** Swap the greybox body for an imported GLB when one is loaded for this card. */
  private attachModel(u: UnitVisual) {
    if (u.model || !u.body) return;
    const sq = squadFor(u.data.cardId);
    if (sq) {
      const group = new THREE.Group();
      const meshes: THREE.Mesh[] = [];
      const soldiers: Soldier[] = [];
      for (const [x, z] of sq.spec.offsets) {
        const inst = instantiateAnimated(sq.asset);
        inst.model.position.set(x, 0, z);
        inst.model.rotation.y = (Math.random() - 0.5) * 0.3;
        if (inst.weapon && sq.spec.weaponScale) inst.weapon.scale.multiply(new THREE.Vector3(...sq.spec.weaponScale));
        group.add(inst.model);
        meshes.push(...inst.meshes);
        const mixer = new THREE.AnimationMixer(inst.model);
        const actions: Soldier["actions"] = {};
        for (const [name, clip] of sq.asset.clips) actions[name] = mixer.clipAction(clip);
        const s: Soldier = { mixer, actions, cur: "", dead: false };
        playClip(s, "Idle", 0);
        mixer.update(Math.random() * 3);
        soldiers.push(s);
      }
      u.body.material = this.hiddenMaterial;
      u.body.add(group);
      u.squad = { group, soldiers };
      u.model = { meshes, flash: sq.asset.flash, barrelZ: 0, barrelKick: 0, turretBase: 0, innerYaw: 0 };
      return;
    }
    const a = unitAsset(u.data.cardId);
    if (!a) return;
    const inst = instantiate(a);
    inst.model.updateMatrixWorld(true);
    // Recoil distance in the barrel's local (authoring) units: ~0.12 world units.
    const barrelKick = inst.barrel ? 0.12 / Math.max(1e-6, inst.barrel.getWorldScale(new THREE.Vector3()).z) : 0;
    u.body.material = this.hiddenMaterial;
    u.body.add(inst.model);
    if (inst.rotor && u.rotor) u.rotor.visible = false;
    u.model = { meshes: inst.meshes, flash: a.flash, barrel: inst.barrel, barrelZ: inst.barrel?.position.z ?? 0, barrelKick, rotor: inst.rotor, turret: inst.turret, turretBase: inst.turret?.rotation.y ?? 0, innerYaw: inst.model.children[0]?.rotation.y ?? 0 };
  }

  private createUnit(e: RenderEntity, now: number): UnitVisual {
    const spec = UNIT_MODELS[e.cardId];
    const root = new THREE.Group();
    const card = getCard(e.cardId);
    let body: THREE.Mesh | null = null;
    if (card && card.kind !== "effect") {
      body = new THREE.Mesh(this.geometryFor(e.cardId), this.material);
      body.castShadow = true;
      body.receiveShadow = card.kind === "emplacement";
      root.add(body);
    }
    let rotor: THREE.Mesh | null = null;
    if (spec?.rotor && body) {
      const k = spec.scale ?? 1;
      rotor = new THREE.Mesh(rotorDisc(spec.rotor.radius * k), this.material);
      rotor.castShadow = true;
      rotor.userData.ownGeometry = true;
      rotor.position.set(0, spec.rotor.y * k, spec.rotor.z * k);
      body.add(rotor);
      if (spec.rotor2) {
        const r2 = new THREE.Mesh(rotorDisc(spec.rotor2.radius * k, 3), this.material);
        r2.castShadow = true;
        r2.userData.ownGeometry = true;
        r2.position.set(0, spec.rotor2.y * k, spec.rotor2.z * k);
        r2.name = "rotor2";
        body.add(r2);
      }
    }
    const footprint = spec?.footprint ?? 1;
    const ring = new THREE.Mesh(teamRing(0xffffff, footprint), new THREE.MeshBasicMaterial({ color: this.teamColor(e.owner), transparent: true, opacity: 0.6, depthWrite: false }));
    ring.userData.ownGeometry = true;
    ring.userData.ownMaterial = true;
    ring.position.y = 0.04;
    ring.renderOrder = 2;
    const marker = new THREE.Mesh(chevron(0xffffff), new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, depthTest: false }));
    marker.userData.ownGeometry = true;
    marker.userData.ownMaterial = true;
    marker.renderOrder = 12;
    root.add(ring);
    this.scene.add(marker);
    root.add(marker);
    let zone: THREE.Mesh | null = null;
    const bal = CARD_BALANCE[e.cardId];
    if (card && (card.kind === "mine" || card.kind === "effect" || card.kind === "sortie") && bal?.radius) {
      zone = new THREE.Mesh(
        new THREE.RingGeometry(bal.radius * 0.9, bal.radius, 40).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: this.teamColor(e.owner), transparent: true, opacity: 0.75, depthWrite: false }),
      );
      zone.userData.ownGeometry = true;
      zone.userData.ownMaterial = true;
      zone.renderOrder = 3;
      zone.position.set(e.tx, 0.06, e.tz);
      this.scene.add(zone);
    }
    this.scene.add(root);
    root.position.set(e.x, spec?.altitude ?? 0, e.z);
    const u: UnitVisual = { data: { ...e }, samples: [{ t: now, x: e.x, z: e.z, h: e.heading }], root, body, rotor, ring, marker, zone, route: null, altitude: spec?.altitude ?? 0, footprint, bornAt: now, rx: e.x, rz: e.z, hitAt: 0, recoilAt: 0, lastDust: 0, lastSmoke: 0, px: e.x, pz: e.z, model: null, aimAt: -1e9 };
    this.attachModel(u);
    if (zone) {
      // Zone lives in world space independent of the unit transform.
      root.userData.zone = zone;
    }
    this.restyleUnit(u);
    return u;
  }

  private restyleUnit(u: UnitVisual) {
    const col = this.teamColor(u.data.owner);
    (u.ring.material as THREE.MeshBasicMaterial).color.setHex(col);
    // Marker geometry carries the team colour; own = up-pointing, enemy = down-pointing (shape cue).
    u.marker.geometry.dispose();
    u.marker.geometry = chevron(col, u.data.owner === this.localSlot);
    if (u.zone) (u.zone.material as THREE.MeshBasicMaterial).color.setHex(col);
    const card = getCard(u.data.cardId);
    if (card?.kind === "sortie") {
      const flying = u.data.state === "pass" || u.data.state === "exit";
      if (u.body) u.body.visible = flying;
      u.ring.visible = false;
      u.marker.visible = flying;
      if (u.zone) u.zone.visible = u.data.state === "warning" || u.data.state === "pass";
      if (!u.route && u.data.state === "warning") {
        const pts = [new THREE.Vector3(u.data.tx, 0.07, u.data.z), new THREE.Vector3(u.data.tx, 0.07, u.data.tz)];
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: col, dashSize: 0.6, gapSize: 0.4 }));
        line.computeLineDistances();
        line.userData.ownGeometry = true;
        line.userData.ownMaterial = true;
        this.scene.add(line);
        u.route = line;
      }
      if (u.route && u.data.state !== "warning") {
        this.scene.remove(u.route);
        u.route.geometry.dispose();
        (u.route.material as THREE.Material).dispose();
        u.route = null;
      }
    } else if (card?.kind === "effect") {
      u.ring.visible = false;
      u.marker.visible = false;
    }
  }

  /** Pick each soldier's clip from the unit's state; casualties fall as the squad loses HP. */
  private updateSquad(u: UnitVisual, moved: number, now: number, dt: number) {
    const sq = u.squad!;
    const n = sq.soldiers.length;
    const alive = u.data.maxHp > 0 ? Math.max(1, Math.ceil((n * u.data.hp) / u.data.maxHp)) : n;
    const firing = now - u.aimAt < 900 || u.data.state === "deployed";
    const walking = moved > 0.0015;
    sq.soldiers.forEach((s, i) => {
      // Fall in reverse order so the front soldiers stay up longest.
      if (!s.dead && i >= alive) {
        s.dead = true;
        playClip(s, "Death", 0.1);
      }
      if (!s.dead) playClip(s, walking ? "Walk" : firing ? "Fire" : "Idle");
      s.mixer.update(dt);
    });
  }

  removeEntityExtras(u: UnitVisual) {
    if (u.zone) this.scene.remove(u.zone);
    if (u.route) this.scene.remove(u.route);
  }

  setPreview(cardId: string | null, x = 0, z = 0, valid = false) {
    if (!cardId) {
      this.preview.visible = false;
      return;
    }
    if (cardId !== this.previewCard) {
      if (this.previewGhost) this.preview.remove(this.previewGhost);
      this.previewGhost = null;
      const card = getCard(cardId);
      if (card && card.kind !== "effect" && card.kind !== "sortie") {
        const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false });
        this.previewGhost = new THREE.Mesh(this.geometryFor(cardId), mat);
        this.previewGhost.position.y = UNIT_MODELS[cardId]?.altitude ?? 0;
        this.preview.add(this.previewGhost);
      }
      const r = CARD_BALANCE[cardId]?.radius ?? UNIT_MODELS[cardId]?.footprint ?? 1;
      this.previewRing.scale.setScalar(r);
      this.previewCard = cardId;
    }
    this.preview.visible = true;
    this.preview.position.set(x, 0, z);
    this.preview.rotation.y = this.localSlot === 0 ? 0 : Math.PI;
    const c = valid ? 0xffffff : 0xff3b30;
    (this.previewRing.material as THREE.MeshBasicMaterial).color.setHex(c);
    if (this.previewGhost) (this.previewGhost.material as THREE.MeshBasicMaterial).color.setHex(valid ? 0xffffff : 0xff6a5f);
  }

  addPending(commandId: string, x: number, z: number) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.7, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false }));
    m.position.set(x, 0.08, z);
    this.scene.add(m);
    this.pending.set(commandId, m);
  }

  resolvePending(commandId: string) {
    const m = this.pending.get(commandId);
    if (!m) return;
    this.scene.remove(m);
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
    this.pending.delete(commandId);
  }

  private spawnPuff(x: number, z: number, color: number) {
    let p = this.puffs.find((q) => !q.mesh.visible);
    if (!p) {
      if (this.puffs.length >= 12) return;
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.6, 1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false }));
      mesh.renderOrder = 4;
      this.scene.add(mesh);
      p = { mesh, t0: 0 };
      this.puffs.push(p);
    }
    p.mesh.visible = true;
    (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
    p.mesh.position.set(x, 0.07, z);
    p.t0 = performance.now();
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = (t: number) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      this.frame(t);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private interpolate(u: UnitVisual, renderT: number) {
    const s = u.samples;
    // Drop samples we no longer need (keep one older than renderT).
    while (s.length > 2 && s[1]!.t <= renderT) s.shift();
    const a = s[0]!;
    const b = s[1];
    if (!b || renderT <= a.t) {
      u.rx = a.x;
      u.rz = a.z;
      return a.h;
    }
    const k = Math.min(1, (renderT - a.t) / Math.max(1, b.t - a.t));
    u.rx = a.x + (b.x - a.x) * k;
    u.rz = a.z + (b.z - a.z) * k;
    let dh = b.h - a.h;
    if (dh > Math.PI) dh -= Math.PI * 2;
    if (dh < -Math.PI) dh += Math.PI * 2;
    return a.h + dh * k;
  }

  private frame(t: number) {
    const now = performance.now();
    const dt = Math.min(0.05, this.lastFrame ? (now - this.lastFrame) / 1000 : 0.016);
    this.lastFrame = now;
    const renderT = now - INTERP_DELAY_MS;
    const camQ = this.camera.quaternion;
    let bars = 0;
    let shadows = 0;
    const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camQ);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camQ);
    /** Bars sit above the object in SCREEN space (camera up), so they never hide under it. */
    const pushBar = (gx: number, gy: number, gz: number, w: number, ratio: number, color: number, lift: number) => {
      if (bars >= MAX_BARS) return;
      const h = 0.3;
      const x = gx + camUp.x * lift;
      const y = gy + camUp.y * lift;
      const z = gz + camUp.z * lift;
      this.tmpM.compose(this.tmpV.set(x, y, z), camQ, this.tmpS.set(w + 0.12, h + 0.12, 1));
      this.bars.bg.setMatrixAt(bars, this.tmpM);
      const fw = Math.max(0.001, w * ratio);
      // Left-align fill along camera right vector.
      const off = (w - fw) / 2;
      this.tmpM.compose(this.tmpV.set(x - right.x * off, y - right.y * off, z - right.z * off), camQ, this.tmpS.set(fw, h, 1));
      this.bars.fill.setMatrixAt(bars, this.tmpM);
      this.bars.fill.setColorAt(bars, this.tmpC.setHex(color));
      bars++;
    };
    const pushShadow = (x: number, z: number, r: number, opacity = 1) => {
      if (shadows >= MAX_SHADOWS) return;
      this.tmpQ.identity();
      this.tmpM.compose(this.tmpV.set(x, 0.03, z), this.tmpQ, this.tmpS.set(r * opacity, 1, r * opacity));
      this.shadows.setMatrixAt(shadows++, this.tmpM);
    };

    for (const u of this.units.values()) {
      const h = this.interpolate(u, renderT);
      const card = getCard(u.data.cardId);
      let y = u.altitude;
      // Transport helicopter: settles low over the drop point while unloading.
      if (u.data.cardId === "hkp4") {
        const want = u.data.state === "holding" ? 0.7 : u.altitude;
        u.hoverY = (u.hoverY ?? u.altitude) + (want - (u.hoverY ?? u.altitude)) * Math.min(1, dt * 2.5);
        y = u.hoverY;
      }
      if (card?.kind === "helicopter") y += Math.sin(now / 420 + u.data.id) * 0.08;
      u.root.position.set(u.rx, 0, u.rz);
      if (u.body) {
        // Deploy: drop in with a small overshoot, plus a dust ring on landing.
        const age = now - u.bornAt;
        const isGroundish = card?.kind === "ground" || card?.kind === "emplacement" || card?.kind === "mine";
        let drop = 0;
        let sq = 1;
        if (isGroundish && age < 160) {
          const k = age / 160;
          drop = (1 - k) * (1 - k) * 0.45;
          sq = k > 0.7 ? 1 - Math.sin(((k - 0.7) / 0.3) * Math.PI) * 0.06 : 1;
          if (age > 110 && age - dt * 1000 <= 110) for (let i = 0; i < 4; i++) this.pfx.dust(u.rx + Math.cos(i * 1.57) * u.footprint * 0.7, u.rz + Math.sin(i * 1.57) * u.footprint * 0.7, 0.6);
        }
        u.body.position.y = y + drop;
        u.body.scale.set(1, sq, 1);
        u.body.rotation.y = h;
        // Recoil: a short kick backwards along the hull when the unit fires.
        const rk = (now - u.recoilAt) / 130;
        if (rk < 1 && card?.kind === "ground") {
          const kick = 0.14 * (1 - rk);
          u.body.position.x = -Math.sin(h) * kick;
          u.body.position.z = -Math.cos(h) * kick;
        } else {
          u.body.position.x = 0;
          u.body.position.z = 0;
        }
        if (card?.kind === "helicopter") u.body.rotation.z = Math.sin(now / 900 + u.data.id) * 0.04;
        const hit = now - u.hitAt < 90;
        if (u.model) {
          for (const m of u.model.meshes) {
            const base = m.userData.baseMaterial as THREE.Material;
            m.material = hit ? (u.model.flash.get(base) ?? base) : base;
          }
          if (u.model.barrel) u.model.barrel.position.z = u.model.barrelZ - (rk < 1 ? u.model.barrelKick * (1 - rk) : 0);
        } else u.body.material = hit ? this.flashMaterial : this.material;
        // Vehicles kick up dust when moving; badly damaged ones trail smoke.
        const moved = Math.hypot(u.rx - u.px, u.rz - u.pz);
        u.px = u.rx;
        u.pz = u.rz;
        if (card?.kind === "ground" && card.unitClass !== "infantry" && moved > 0.004 && now - u.lastDust > 140) {
          u.lastDust = now;
          // River craft leave white wake instead of dust.
          if (u.data.cardId === "strb90") this.pfx.smoke(u.rx - Math.sin(h) * 1.1, -0.1, u.rz - Math.cos(h) * 1.1, 0.55, 0xe8f0ee, 700, 0.05);
          else this.pfx.dust(u.rx - Math.sin(h) * u.footprint * 0.8, u.rz - Math.cos(h) * u.footprint * 0.8, 0.45);
        }
        if (u.squad) this.updateSquad(u, moved, now, dt);
        // Dug-in machine-gun team: sandbag ring.
        if (u.data.cardId === "mg58") {
          let bags = u.body.getObjectByName("bags");
          if (!bags && u.data.state === "deployed") {
            bags = new THREE.Mesh(sandbagRing(), this.material);
            bags.name = "bags";
            bags.userData.ownGeometry = true;
            bags.castShadow = true;
            u.body.add(bags);
          }
          if (bags) bags.visible = u.data.state === "deployed";
        }
        if ((card?.kind === "ground" || card?.kind === "helicopter") && card.unitClass !== "infantry" && u.data.maxHp > 1 && u.data.hp / u.data.maxHp < 0.35 && now - u.lastSmoke > 380) {
          u.lastSmoke = now;
          this.pfx.smoke(u.rx, y + 0.7, u.rz, 0.5, 0x3e3c39, 1100, 0.8);
        }
      }
      if (u.rotor) {
        u.rotor.rotation.y = now / 45;
        const r2 = u.body?.getObjectByName("rotor2");
        if (r2) r2.rotation.y = -now / 45; // tandem rotors counter-rotate
      }
      if (u.model?.rotor) u.model.rotor.rotation.y = now / 45;
      if (u.model?.turret && u.body) {
        // Presentation only: track the last target while engaged, then return to forward.
        let want = 0;
        if (now - u.aimAt < 2500 && u.data.aimX !== undefined && u.data.aimZ !== undefined) {
          want = Math.atan2(u.data.aimX - u.rx, u.data.aimZ - u.rz) - u.body.rotation.y - u.model.innerYaw;
        }
        const t = u.model.turret;
        let d = u.model.turretBase + want - t.rotation.y;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        const maxStep = 4.5 * dt;
        t.rotation.y += Math.max(-maxStep, Math.min(maxStep, d));
      }
      // Ownership chevron at the left end of the health bar, facing the camera (shape + colour cue).
      const lift = u.footprint + 0.55 + y * 0.35;
      const barW = 1.5;
      u.marker.position.set(camUp.x * lift - right.x * (barW / 2 + 0.45), y + camUp.y * lift - right.y * (barW / 2 + 0.45), camUp.z * lift - right.z * (barW / 2 + 0.45));
      u.marker.quaternion.copy(camQ);
      if (this.localSlot === 1) u.marker.rotateZ(0); // chevron orientation is screen-relative already
      if (u.zone && (card?.kind === "sortie" || u.data.cardId === "barrage")) {
        const pulse = 0.75 + 0.25 * Math.sin(now / 120);
        (u.zone.material as THREE.MeshBasicMaterial).opacity = u.data.state === "warning" ? pulse : 0.5;
      }
      const flying = card?.kind === "sortie" ? u.data.state === "pass" || u.data.state === "exit" : true;
      if (u.body && flying && card?.kind !== "effect" && u.altitude > 0) {
        // Air units keep a soft grounding blob in addition to the real shadow (readability).
        pushShadow(u.rx + (u.altitude > 0 ? 0.6 : 0), u.rz + (u.altitude > 0 ? 0.4 : 0), u.footprint * (u.altitude > 0 ? 0.75 : 1.05), 1);
      }
      if (u.body && u.data.maxHp > 1 && card?.kind !== "mine" && (card?.kind !== "sortie" || u.data.state === "pass")) {
        pushBar(u.rx, y, u.rz, barW, Math.max(0, u.data.hp / u.data.maxHp), this.teamColor(u.data.owner), lift);
      }
    }
    if (this.arena) {
      for (const [id, sm] of this.structModels) {
        const mesh = this.arena.structures.get(id)!;
        const hp = this.structureHp.get(id);
        if (sm.turret) {
          let want = 0;
          if (now - sm.aimAt < 2500) want = Math.atan2(sm.aimX - mesh.position.x, sm.aimZ - mesh.position.z) - mesh.rotation.y - sm.innerYaw;
          let d = sm.turretBase + want - sm.turret.rotation.y;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          sm.turret.rotation.y += Math.max(-3.5 * dt, Math.min(3.5 * dt, d));
        }
        // Damaged state (below 50%): swap to the damaged shell (if delivered) and smoulder.
        const dmg = !!hp && hp.hp > 0 && hp.hp / hp.max < 0.5;
        if (dmg !== sm.isDamaged && sm.damaged) {
          sm.isDamaged = dmg;
          sm.intact.visible = !dmg;
          sm.damaged.visible = dmg;
          if (dmg) this.spawnBoom(mesh.position.x, mesh.position.z, 1.4, false);
        }
        if (dmg && now - sm.lastSmoke > 420) {
          sm.lastSmoke = now;
          this.pfx.smoke(mesh.position.x + (Math.random() - 0.5) * 0.8, 1.1, mesh.position.z + (Math.random() - 0.5) * 0.8, 0.7, 0x55524d, 1600, 0.8);
        }
      }
      for (const [id, mesh] of this.arena.structures) {
        const s = this.structureHp.get(id);
        if (!s || s.hp <= 0) continue; // destroyed towers have no bar
        const owner = id.startsWith("s0") ? 0 : 1;
        const isHq = id.endsWith("hq");
        // The far HQ sits right under the top HUD: draw its bar below it (screen space) so it stays visible.
        const farHq = isHq && owner !== this.localSlot;
        pushBar(mesh.position.x, farHq ? 0.6 : isHq ? 2.6 : 1.9, mesh.position.z, isHq ? 3.0 : 2.2, Math.max(0, s.hp / s.max), this.teamColor(owner), farHq ? -2.6 : isHq ? 2.2 : 1.6);
      }
    }
    this.bars.bg.count = bars;
    this.bars.fill.count = bars;
    this.bars.bg.instanceMatrix.needsUpdate = true;
    this.bars.fill.instanceMatrix.needsUpdate = true;
    if (this.bars.fill.instanceColor) this.bars.fill.instanceColor.needsUpdate = true;
    this.shadows.count = shadows;
    this.shadows.instanceMatrix.needsUpdate = true;

    for (const p of this.puffs) {
      if (!p.mesh.visible) continue;
      const k = (now - p.t0) / 500;
      if (k >= 1) {
        p.mesh.visible = false;
        continue;
      }
      p.mesh.scale.setScalar(0.6 + k * 1.6);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - k);
    }
    for (const f of this.fx) {
      if (!f.mesh.visible) continue;
      const k = (now - f.t0) / f.dur;
      if (k >= 1) {
        f.mesh.visible = false;
        continue;
      }
      const mat = f.mesh.material as THREE.MeshBasicMaterial;
      if (f.kind === "smoke") {
        f.mesh.scale.multiplyScalar(1.012);
        f.mesh.position.y += 0.004;
        mat.opacity = 0.55 * (1 - k);
      } else if (f.kind === "boom") {
        f.mesh.scale.multiplyScalar(1.06);
        mat.opacity = 0.9 * (1 - k);
      } else mat.opacity = 1 - k;
    }
    for (const m of this.pending.values()) m.scale.setScalar(0.9 + 0.15 * Math.sin(now / 90));
    // Wrecks smoulder, then sink away; old removal records expire.
    for (const w of [...this.wrecks]) {
      const age = now - w.t0;
      if (age < 3200 && now - w.lastSmoke > 420) {
        w.lastSmoke = now;
        this.pfx.smoke(w.mesh.position.x, 0.6, w.mesh.position.z, 0.75, 0x55524d, 1500, 0.7);
      }
      if (age > 5000) w.mesh.position.y -= dt * 0.6;
      if (age > 6500) this.removeWreck(w);
    }
    for (const [id, r] of this.lastRemoved) if (now - r.t > 1500) this.lastRemoved.delete(id);
    if (this.arena) this.arena.updateWater(now / 1000);
    this.pfx.update(now, dt);
    for (let i = this.dying.length - 1; i >= 0; i--) {
      const d = this.dying[i]!;
      const age = now - d.t0;
      for (const s of d.squad.soldiers) s.mixer.update(dt);
      if (age > 2600) d.squad.group.position.y -= dt * 0.4; // sink away
      if (age > 3600) {
        this.scene.remove(d.squad.group);
        this.dying.splice(i, 1);
      }
    }
    if (this.preview.visible) this.previewRing.rotation.y = now / 800;
    void this.estServerTick;

    this.adaptQuality(now, dt);
    if (!this.contextLost) this.renderer.render(this.scene, this.camera);
    const info = this.renderer.info.render;
    this.stats.record(t, info.calls, info.triangles);
  }

  /**
   * Presentation quality guard: if frames stay slow (>28 ms avg over ~3 s), step down soft shadows →
   * hard shadows at half resolution → no shadow map (blob shadows remain). Never affects gameplay.
   */
  private qualityLevel = 0;
  private slowSince = 0;
  private frameAvg = 16;
  /** `?hq` locks full quality (visual review captures on slow software GPUs). */
  private readonly lockQuality = typeof location !== "undefined" && new URLSearchParams(location.search).has("hq");
  private adaptQuality(now: number, dt: number) {
    if (this.lockQuality) return;
    this.frameAvg = this.frameAvg * 0.95 + dt * 1000 * 0.05;
    if (this.frameAvg < 28 || this.qualityLevel >= 2) {
      this.slowSince = 0;
      return;
    }
    if (!this.slowSince) this.slowSince = now;
    if (now - this.slowSince < 3000) return;
    this.slowSince = 0;
    this.qualityLevel++;
    if (this.qualityLevel === 1) {
      this.renderer.shadowMap.type = THREE.BasicShadowMap;
      this.sun.shadow.mapSize.set(1024, 1024);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    } else {
      this.renderer.shadowMap.enabled = false;
      this.sun.castShadow = false;
    }
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) m.needsUpdate = true;
    });
  }

  get quality() {
    return ["soft-shadows", "hard-shadows", "no-shadows"][this.qualityLevel]!;
  }

  dispose() {
    this.disposed = true;
    this.stop();
    this.resizeObserver.disconnect();
    this.canvas.removeEventListener("webglcontextlost", this.onLost);
    this.canvas.removeEventListener("webglcontextrestored", this.onRestored);
    this.clearEntities();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    for (const g of this.geoCache.values()) g.dispose();
    this.pfx.dispose();
    this.arena?.dispose();
    this.flashMaterial.dispose();
    this.wreckMaterial.dispose();
    this.renderer.dispose();
  }
}
