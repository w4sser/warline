/**
 * Presentation-only particle effects (smoke, dust, muzzle/impact flashes, debris, scorch marks).
 * Pooled and capped so a long firefight never allocates or starves destruction bursts. Never reads or
 * writes gameplay state.
 */
import * as THREE from "three";

function canvasTexture(draw: (g: CanvasRenderingContext2D, s: number) => void, size = 64): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const softDisc = () =>
  canvasTexture((g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.45, "rgba(255,255,255,0.75)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
  });
const puffy = () =>
  canvasTexture((g, s) => {
    // Lumpy cartoon smoke: a few overlapping soft discs.
    const blobs = [
      [0.5, 0.55, 0.32],
      [0.36, 0.5, 0.22],
      [0.64, 0.46, 0.24],
      [0.5, 0.36, 0.2],
    ];
    for (const [x, y, r] of blobs) {
      const gr = g.createRadialGradient(x! * s, y! * s, 0, x! * s, y! * s, r! * s);
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(0.75, "rgba(255,255,255,0.92)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, s, s);
    }
  });
const star = () =>
  canvasTexture((g, s) => {
    g.translate(s / 2, s / 2);
    const r = g.createRadialGradient(0, 0, 0, 0, 0, s / 2);
    r.addColorStop(0, "rgba(255,255,240,1)");
    r.addColorStop(0.25, "rgba(255,220,120,0.95)");
    r.addColorStop(1, "rgba(255,140,40,0)");
    g.fillStyle = r;
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rr = i % 2 ? s * 0.18 : s * 0.5;
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
  });

interface Particle {
  sprite: THREE.Sprite;
  t0: number;
  dur: number;
  vx: number;
  vy: number;
  vz: number;
  s0: number;
  s1: number;
  a0: number;
  kind: "smoke" | "flash" | "dust";
}

export class ParticleFx {
  private pool: Particle[] = [];
  private tex = { soft: softDisc(), puff: puffy(), star: star() };
  private debris: THREE.InstancedMesh;
  private debrisState: { t0: number; dur: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; spin: number; s: number }[] = [];
  private debrisNext = 0;
  private scorch: THREE.InstancedMesh;
  private scorchState: { t0: number; x: number; z: number; r: number }[] = [];
  private scorchNext = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private sv = new THREE.Vector3();
  readonly caps = { particles: 140, debris: 64, scorch: 24 };

  constructor(private scene: THREE.Scene) {
    const dGeo = new THREE.BoxGeometry(1, 0.6, 0.8);
    this.debris = new THREE.InstancedMesh(dGeo, new THREE.MeshLambertMaterial({ color: 0x3d3a34 }), this.caps.debris);
    this.debris.frustumCulled = false;
    this.debris.count = this.caps.debris;
    this.debris.castShadow = true;
    for (let i = 0; i < this.caps.debris; i++) {
      this.debrisState.push({ t0: -1, dur: 0, x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, r: 0, spin: 0, s: 0 });
      this.debris.setMatrixAt(i, this.m.makeScale(0, 0, 0));
    }
    scene.add(this.debris);
    const sGeo = new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2);
    this.scorch = new THREE.InstancedMesh(sGeo, new THREE.MeshBasicMaterial({ color: 0x1f1c18, transparent: true, opacity: 0.42, depthWrite: false }), this.caps.scorch);
    this.scorch.frustumCulled = false;
    this.scorch.renderOrder = 1;
    this.scorch.count = this.caps.scorch;
    for (let i = 0; i < this.caps.scorch; i++) {
      this.scorchState.push({ t0: -1, x: 0, z: 0, r: 0 });
      this.scorch.setMatrixAt(i, this.m.makeScale(0, 0, 0));
    }
    scene.add(this.scorch);
  }

  private acquire(kind: Particle["kind"]): Particle | null {
    let p = this.pool.find((x) => !x.sprite.visible);
    if (!p) {
      if (this.pool.length >= this.caps.particles) {
        // Recycle the oldest smoke/dust; never steal a flash.
        p = this.pool.filter((x) => x.kind !== "flash").sort((a, b) => a.t0 - b.t0)[0];
        if (!p) return null;
      } else {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
        sprite.renderOrder = 7;
        this.scene.add(sprite);
        p = { sprite, t0: 0, dur: 0, vx: 0, vy: 0, vz: 0, s0: 1, s1: 1, a0: 1, kind };
        this.pool.push(p);
      }
    }
    p.kind = kind;
    const mat = p.sprite.material;
    mat.map = kind === "flash" ? this.tex.star : kind === "smoke" ? this.tex.puff : this.tex.soft;
    mat.blending = kind === "flash" ? THREE.AdditiveBlending : THREE.NormalBlending;
    mat.needsUpdate = true;
    p.sprite.visible = true;
    p.t0 = performance.now();
    return p;
  }

  smoke(x: number, y: number, z: number, size: number, color = 0xd9d5cd, dur = 1400, rise = 0.6) {
    const p = this.acquire("smoke");
    if (!p) return;
    p.sprite.position.set(x, y, z);
    p.sprite.material.color.setHex(color);
    p.sprite.material.rotation = Math.random() * Math.PI * 2;
    Object.assign(p, { dur, vx: (Math.random() - 0.5) * 0.25, vy: rise, vz: (Math.random() - 0.5) * 0.25, s0: size * 0.6, s1: size * 1.7, a0: 0.9 });
  }

  dust(x: number, z: number, size = 0.5, color = 0xe8dcc0) {
    const p = this.acquire("dust");
    if (!p) return;
    p.sprite.position.set(x, 0.15, z);
    p.sprite.material.color.setHex(color);
    Object.assign(p, { dur: 650, vx: (Math.random() - 0.5) * 0.3, vy: 0.25, vz: (Math.random() - 0.5) * 0.3, s0: size * 0.6, s1: size * 1.5, a0: 0.5 });
  }

  flash(x: number, y: number, z: number, size: number, color = 0xffd27a, dur = 90) {
    const p = this.acquire("flash");
    if (!p) return;
    p.sprite.position.set(x, y, z);
    p.sprite.material.color.setHex(color);
    p.sprite.material.rotation = Math.random() * Math.PI;
    Object.assign(p, { dur, vx: 0, vy: 0, vz: 0, s0: size, s1: size * 1.25, a0: 1 });
  }

  /** Destruction: fireball flash, rolling smoke, flying debris, scorch decal. */
  explosion(x: number, z: number, size = 1, scorch = true) {
    this.flash(x, 0.6 * size, z, 2.6 * size, 0xffb050, 260);
    this.flash(x, 0.4, z, 1.4 * size, 0xfff3c0, 140);
    // Fireball: bright orange puffs that bloom and burn out before the smoke takes over.
    for (let i = 0; i < 3; i++) this.smoke(x + (Math.random() - 0.5) * 0.6 * size, 0.5 + i * 0.12, z + (Math.random() - 0.5) * 0.6 * size, 1.2 * size, i ? 0xff9a3a : 0xffc65a, 420 + i * 80, 1.1);
    for (let i = 0; i < 4; i++) this.smoke(x + (Math.random() - 0.5) * 0.9 * size, 0.5 + i * 0.18, z + (Math.random() - 0.5) * 0.9 * size, 1.6 * size, i % 2 ? 0x8e8a82 : 0xe6e2da, 1700 + i * 260, 0.75);
    this.debrisBurst(x, z, Math.round(6 * size), size);
    if (scorch) this.scorchMark(x, z, 0.9 * size);
  }

  debrisBurst(x: number, z: number, n: number, size = 1) {
    const now = performance.now();
    for (let k = 0; k < n; k++) {
      const i = this.debrisNext++ % this.caps.debris;
      const a = Math.random() * Math.PI * 2;
      const sp = (1.2 + Math.random() * 2.2) * size;
      Object.assign(this.debrisState[i]!, { t0: now, dur: 1400, x, y: 0.4, z, vx: Math.cos(a) * sp, vy: 3 + Math.random() * 2.5, vz: Math.sin(a) * sp, r: Math.random() * 6, spin: (Math.random() - 0.5) * 14, s: (0.08 + Math.random() * 0.12) * size });
    }
  }

  scorchMark(x: number, z: number, r: number) {
    const i = this.scorchNext++ % this.caps.scorch;
    Object.assign(this.scorchState[i]!, { t0: performance.now(), x, z, r });
  }

  update(now: number, dt: number) {
    for (const p of this.pool) {
      if (!p.sprite.visible) continue;
      const k = (now - p.t0) / p.dur;
      if (k >= 1) {
        p.sprite.visible = false;
        continue;
      }
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      const ease = 1 - (1 - k) * (1 - k);
      const s = p.s0 + (p.s1 - p.s0) * ease;
      p.sprite.scale.set(s, s, 1);
      p.sprite.material.opacity = p.kind === "flash" ? p.a0 * (1 - k) : p.a0 * (1 - k * k) * Math.min(1, k * 8 + 0.35);
    }
    let dirty = false;
    for (let i = 0; i < this.debrisState.length; i++) {
      const d = this.debrisState[i]!;
      if (d.t0 < 0) continue;
      const k = (now - d.t0) / d.dur;
      if (k >= 1) {
        d.t0 = -1;
        this.debris.setMatrixAt(i, this.m.makeScale(0, 0, 0));
        dirty = true;
        continue;
      }
      d.vy -= 9.8 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      if (d.y < 0.05) {
        d.y = 0.05;
        d.vy = Math.abs(d.vy) * 0.25;
        d.vx *= 0.6;
        d.vz *= 0.6;
        d.spin *= 0.5;
      }
      d.r += d.spin * dt;
      const s = d.s * (k > 0.8 ? (1 - k) / 0.2 : 1);
      this.q.setFromEuler(this.e.set(d.r, d.r * 0.7, d.r * 0.3));
      this.m.compose(this.v.set(d.x, d.y, d.z), this.q, this.sv.set(s, s, s));
      this.debris.setMatrixAt(i, this.m);
      dirty = true;
    }
    if (dirty) this.debris.instanceMatrix.needsUpdate = true;
    let sd = false;
    for (let i = 0; i < this.scorchState.length; i++) {
      const s = this.scorchState[i]!;
      if (s.t0 < 0) continue;
      const k = (now - s.t0) / 9000;
      const r = k >= 1 ? 0 : s.r * (k > 0.85 ? (1 - k) / 0.15 : 1);
      if (k >= 1) s.t0 = -1;
      this.q.identity();
      this.m.compose(this.v.set(s.x, 0.025 + i * 0.0004, s.z), this.q, this.sv.set(r, 1, r));
      this.scorch.setMatrixAt(i, this.m);
      sd = true;
    }
    if (sd) this.scorch.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    for (const p of this.pool) {
      this.scene.remove(p.sprite);
      p.sprite.material.dispose();
    }
    for (const t of Object.values(this.tex)) t.dispose();
    this.debris.geometry.dispose();
    (this.debris.material as THREE.Material).dispose();
    this.scorch.geometry.dispose();
    (this.scorch.material as THREE.Material).dispose();
  }
}
