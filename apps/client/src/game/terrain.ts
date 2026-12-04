/**
 * Painted battlefield ground (Battle Art Direction v0.1, step 2 terrain slice).
 * Presentation only: lane widths, river span, bridges and collision live in @warline/content.
 *
 * One canvas covers the battlefield and its forest margin; it is painted once at load with
 * low-frequency colour variation, worn dirt tracks with ruts, trampled aprons, damp river
 * banks and soft contact shading. The ground mesh dips into a shallow river channel.
 */
import * as THREE from "three";
import { ARENA } from "@warline/content";

/** Painted region, metres (x: ±HALF_X, z: ±HALF_Z). */
export const TERRAIN = { HALF_X: 20, HALF_Z: 24, PPM: 25.6, waterY: -0.2, bedY: -0.38, bankIn: 0.95, bankOut: 1.5 } as const;
/** Flat colour of the forest floor outside the painted region (the canvas fades to it). */
export const FOREST_FLOOR = "#5f7444";

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Ground height (presentation): flat field, shallow river channel with eased banks. */
export function groundHeight(z: number): number {
  const a = Math.abs(z);
  if (a >= TERRAIN.bankOut) return 0;
  if (a <= TERRAIN.bankIn) return TERRAIN.bedY;
  const t = (a - TERRAIN.bankIn) / (TERRAIN.bankOut - TERRAIN.bankIn);
  const s = t * t * (3 - 2 * t);
  return TERRAIN.bedY * (1 - s);
}

/** Grid with dense rows across the river banks, sparse elsewhere. */
export function groundGeometry(): THREE.BufferGeometry {
  const xs: number[] = [];
  for (let x = -TERRAIN.HALF_X; x <= TERRAIN.HALF_X + 1e-6; x += 0.5) xs.push(x);
  const zs: number[] = [];
  for (let z = -TERRAIN.HALF_Z; z <= TERRAIN.HALF_Z + 1e-6; ) {
    zs.push(z);
    z += Math.abs(z) < 2.2 ? 0.1 : 0.5;
  }
  const pos: number[] = [];
  const uv: number[] = [];
  for (const z of zs)
    for (const x of xs) {
      pos.push(x, groundHeight(z), z);
      uv.push((x + TERRAIN.HALF_X) / (2 * TERRAIN.HALF_X), 1 - (z + TERRAIN.HALF_Z) / (2 * TERRAIN.HALF_Z));
    }
  const idx: number[] = [];
  const W = xs.length;
  for (let j = 0; j < zs.length - 1; j++)
    for (let i = 0; i < W - 1; i++) {
      const a = j * W + i;
      idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Forest-floor strips around the painted region (no overlap with the river channel). */
export function outerGeometry(): THREE.BufferGeometry[] {
  const B = 80;
  const { HALF_X: hx, HALF_Z: hz } = TERRAIN;
  const strip = (w: number, d: number, x: number, z: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, -0.005, z);
  return [strip(2 * B, B - hz, 0, -(hz + B) / 2), strip(2 * B, B - hz, 0, (hz + B) / 2), strip(B - hx, 2 * hz, -(hx + B) / 2, 0), strip(B - hx, 2 * hz, (hx + B) / 2, 0)];
}

export function paintTerrain(): THREE.CanvasTexture {
  const { HALF_X, HALF_Z, PPM } = TERRAIN;
  const W = Math.round(2 * HALF_X * PPM);
  const H = Math.round(2 * HALF_Z * PPM);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const rand = seeded(23);
  const px = (x: number) => (x + HALF_X) * PPM;
  const pz = (z: number) => (z + HALF_Z) * PPM;

  // Value-noise octaves: tiny random canvases upscaled with smoothing.
  const noise = (cols: number, rows: number, alpha: number, light: string, dark: string, comp: GlobalCompositeOperation = "source-over") => {
    const n = document.createElement("canvas");
    n.width = cols;
    n.height = rows;
    const ng = n.getContext("2d")!;
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const v = rand();
        ng.fillStyle = v > 0.5 ? light : dark;
        ng.globalAlpha = Math.abs(v - 0.5) * 2;
        ng.fillRect(x, y, 1, 1);
      }
    g.save();
    g.globalAlpha = alpha;
    g.globalCompositeOperation = comp;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(n, 0, 0, W, H);
    g.restore();
  };
  const blob = (x: number, z: number, r: number, color: string, alpha: number) => {
    const gr = g.createRadialGradient(px(x), pz(z), 0, px(x), pz(z), r * PPM);
    gr.addColorStop(0, color);
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = gr;
    g.beginPath();
    g.arc(px(x), pz(z), r * PPM, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };

  // 1) Grass field: broad sage/olive with a few large lighter and darker patches.
  g.fillStyle = "#76894f";
  g.fillRect(0, 0, W, H);
  noise(6, 7, 0.55, "#949c66", "#5c6f3d");
  noise(18, 22, 0.34, "#8b9660", "#64773f");
  noise(70, 84, 0.14, "#9ba070", "#566a39");
  // Dry, trampled patches: broad yellow-brown wear, denser toward the contested middle.
  for (let i = 0; i < 46; i++) {
    const z = (rand() - 0.5) * 2 * (rand() < 0.6 ? 9 : HALF_Z);
    blob((rand() - 0.5) * 2 * HALF_X, z, 1.0 + rand() * 2.4, rand() < 0.5 ? "#a39a68" : "#8f8458", 0.2 + rand() * 0.22);
  }
  // Sparse darker tufts for scale (not photo-noise).
  for (let i = 0; i < 900; i++) {
    const x = (rand() - 0.5) * 2 * HALF_X;
    const z = (rand() - 0.5) * 2 * HALF_Z;
    g.fillStyle = rand() < 0.5 ? "rgba(70,92,48,0.35)" : "rgba(150,165,105,0.3)";
    g.beginPath();
    g.ellipse(px(x), pz(z), (0.06 + rand() * 0.1) * PPM, (0.05 + rand() * 0.07) * PPM, rand() * 3, 0, Math.PI * 2);
    g.fill();
  }

  // 2) Forest-floor framing outside the playable area (soft, no hard border).
  const edge = g.createLinearGradient(0, 0, W, 0);
  const ex0 = px(-ARENA.halfWidth - 0.4) / W;
  const ex1 = px(-ARENA.halfWidth - 3.5) / W;
  edge.addColorStop(0, FOREST_FLOOR);
  edge.addColorStop(Math.max(0, ex1), FOREST_FLOOR);
  edge.addColorStop(ex0, "rgba(95,116,68,0)");
  edge.addColorStop(1 - ex0, "rgba(95,116,68,0)");
  edge.addColorStop(Math.min(1, 1 - ex1), FOREST_FLOOR);
  edge.addColorStop(1, FOREST_FLOOR);
  g.save();
  g.globalAlpha = 0.85;
  g.fillStyle = edge;
  g.fillRect(0, 0, W, H);
  g.restore();
  const edgeZ = g.createLinearGradient(0, 0, 0, H);
  const ez0 = pz(-ARENA.halfLength - 0.6) / H;
  const ez1 = pz(-ARENA.halfLength - 4) / H;
  edgeZ.addColorStop(0, FOREST_FLOOR);
  edgeZ.addColorStop(Math.max(0, ez1), FOREST_FLOOR);
  edgeZ.addColorStop(ez0, "rgba(95,116,68,0)");
  edgeZ.addColorStop(1 - ez0, "rgba(95,116,68,0)");
  edgeZ.addColorStop(Math.min(1, 1 - ez1), FOREST_FLOOR);
  edgeZ.addColorStop(1, FOREST_FLOOR);
  g.save();
  g.globalAlpha = 0.85;
  g.fillStyle = edgeZ;
  g.fillRect(0, 0, W, H);
  g.restore();

  // 3) Worn dirt tracks. A brush of overlapping discs gives irregular, soft edges.
  type P = [number, number];
  const bez = (a: P, b: P, c: P, d: P, n: number): P[] => {
    const out: P[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      out.push([u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]]);
    }
    return out;
  };
  const line = (a: P, b: P, n: number): P[] => Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n] as P);
  const brush = (path: P[], r: number, color: string, alpha: number, jitter: number, step = 0.12) => {
    g.save();
    g.fillStyle = color;
    for (let i = 0; i < path.length - 1; i++) {
      const [x0, z0] = path[i]!;
      const [x1, z1] = path[i + 1]!;
      const len = Math.hypot(x1 - x0, z1 - z0);
      const n = Math.max(1, Math.ceil(len / step));
      for (let k = 0; k < n; k++) {
        const t = k / n;
        const rr = r * (1 + (rand() - 0.5) * jitter);
        g.globalAlpha = alpha * (0.75 + rand() * 0.25);
        g.beginPath();
        g.arc(px(x0 + (x1 - x0) * t + (rand() - 0.5) * jitter * 0.3), pz(z0 + (z1 - z0) * t), rr * PPM, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  };
  const offset = (path: P[], d: number): P[] =>
    path.map((p, i) => {
      const a = path[Math.max(0, i - 1)]!;
      const b = path[Math.min(path.length - 1, i + 1)]!;
      const tx = b[0] - a[0];
      const tz = b[1] - a[1];
      const l = Math.hypot(tx, tz) || 1;
      return [p[0] + (-tz / l) * d, p[1] + (tx / l) * d] as P;
    });
  const tracks: P[][] = [];
  for (const s of [-1, 1])
    for (const lx of ARENA.laneX) {
      const sideIn = -Math.sign(lx);
      const run = line([lx, s * (TERRAIN.bankOut - 0.4)], [lx, s * (ARENA.outpost.z - 0.4)], 30);
      // Outposts sit almost level with the HQ: a short track bends from the outpost apron into the HQ apron.
      const toHq = bez([lx, s * ARENA.outpost.z], [lx + sideIn * 1.2, s * (ARENA.outpost.z + 1.6)], [lx + sideIn * 2.6, s * (ARENA.hq.z + 0.3)], [lx + sideIn * 3.8, s * ARENA.hq.z], 24);
      tracks.push(run, toHq);
    }
  // Shoulders (worn grass), body, wear variation, then ruts with a grassy middle strip.
  for (const t of tracks) brush(t, 1.32, "#9a9468", 0.55, 0.35);
  for (const t of tracks) brush(t, 1.02, "#b7a17a", 0.9, 0.25);
  for (const t of tracks) brush(t, 0.7, "#c2ad86", 0.35, 0.5, 0.3);
  for (const t of tracks) {
    brush(offset(t, 0.48), 0.17, "#9e8966", 0.4, 0.45, 0.1);
    brush(offset(t, -0.48), 0.17, "#9e8966", 0.4, 0.45, 0.1);
    brush(t, 0.14, "#9a9a66", 0.35, 0.6, 0.15);
  }
  // Trampled aprons around structures + soft contact shading at their footprints.
  for (const s of [-1, 1]) {
    blob(0, s * ARENA.hq.z, 3.6, "#b19c76", 0.85);
    blob(0, s * ARENA.hq.z, 4.4, "#9a9468", 0.35);
    for (const lx of ARENA.laneX) {
      blob(lx, s * ARENA.outpost.z, 2.3, "#b19c76", 0.85);
      blob(lx, s * ARENA.outpost.z, 2.9, "#9a9468", 0.3);
      blob(lx, s * ARENA.outpost.z, 1.25, "rgba(40,36,28,1)", 0.22);
    }
    blob(0, s * ARENA.hq.z, 2.2, "rgba(40,36,28,1)", 0.35);
  }
  // Fine grit over dirt only would need masking; a light global grain is enough at phone scale.
  noise(160, 192, 0.05, "#ffffff", "#000000", "soft-light");

  // 3b) Battle wear (flat decals only — never reads as cover): tank tracks across the grass,
  // muddy bridge approaches, scorch and shell craters, densest in the contested middle third.
  const trackPair = (pts: P[], alpha: number) => {
    brush(offset(pts, 0.55), 0.12, "#5b5236", alpha, 0.4, 0.07);
    brush(offset(pts, -0.55), 0.12, "#5b5236", alpha, 0.4, 0.07);
  };
  for (let i = 0; i < 9; i++) {
    const s = rand() < 0.5 ? -1 : 1;
    const lx = ARENA.laneX[rand() < 0.5 ? 0 : 1];
    const z0 = s * (3 + rand() * 6);
    const dx = (rand() < 0.5 ? -1 : 1) * (2 + rand() * 3.5);
    trackPair(bez([lx, z0], [lx + dx * 0.3, z0 + s * 1.5], [lx + dx * 0.8, z0 + s * 2.2], [lx + dx, z0 + s * (2.5 + rand() * 2)], 24), 0.22 + rand() * 0.12);
  }
  for (const s of [-1, 1])
    for (const lx of ARENA.laneX) {
      blob(lx, s * (TERRAIN.bankOut + 0.9), 2.0, "#6d5f44", 0.55);
      blob(lx + (rand() - 0.5), s * (TERRAIN.bankOut + 1.6), 1.4, "#5d5139", 0.35);
    }
  const crater = (x: number, z: number, r: number) => {
    // Irregular scorch: a few offset soft blotches instead of one perfect halo.
    for (let k = 0; k < 3; k++) blob(x + (rand() - 0.5) * r, z + (rand() - 0.5) * r, r * (1.2 + rand() * 0.9), "rgba(52,46,34,1)", 0.12 + rand() * 0.08);
    g.save();
    g.translate(px(x), pz(z));
    g.scale(1, 0.92 + rand() * 0.16);
    const rim = g.createRadialGradient(0, 0, r * 0.35 * PPM, 0, 0, r * 1.15 * PPM);
    const dk = 0.55 + rand() * 0.35;
    rim.addColorStop(0, `rgba(62,54,40,${dk})`);
    rim.addColorStop(0.55, `rgba(96,84,62,${dk * 0.85})`);
    rim.addColorStop(0.8, "rgba(146,132,100,0.6)"); // thrown-up lip catches light
    rim.addColorStop(1, "rgba(150,136,104,0)");
    g.fillStyle = rim;
    g.beginPath();
    g.arc(0, 0, r * 1.15 * PPM, 0, Math.PI * 2);
    g.fill();
    g.restore();
    for (let k = 0; k < 4; k++) {
      const a = rand() * Math.PI * 2;
      const d = r * (1.1 + rand() * 0.8);
      blob(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.1 + rand() * 0.14, "rgba(84,72,52,1)", 0.3);
    }
  };
  for (let i = 0; i < 15; i++) {
    const mid = rand() < 0.6;
    const x = (rand() - 0.5) * 2 * (ARENA.halfWidth + 1);
    const z = (rand() < 0.5 ? -1 : 1) * (mid ? 2.2 + rand() * 6.5 : 2.2 + rand() * 13);
    if (Math.abs(Math.abs(z) - ARENA.hq.z) < 2.2 && Math.abs(x) < 2.5) continue; // keep HQ aprons readable
    crater(x, z, 0.22 + rand() * 0.42);
  }
  for (let i = 0; i < 10; i++) blob((rand() - 0.5) * 2 * ARENA.halfWidth, (rand() < 0.5 ? -1 : 1) * (2.5 + rand() * 9), 0.8 + rand() * 1.2, "rgba(40,36,28,1)", 0.18);

  // 4) River banks: damp dark soil sliding into the water, grass darkened above the bank.
  for (const s of [-1, 1]) {
    const zTop = s * (TERRAIN.bankOut + 0.6);
    const zWater = s * 1.12;
    const gr = g.createLinearGradient(0, pz(zTop), 0, pz(zWater));
    gr.addColorStop(0, "rgba(85,100,60,0)");
    gr.addColorStop(0.35, "rgba(85,100,60,0.55)");
    gr.addColorStop(0.62, "rgba(110,98,74,0.95)");
    gr.addColorStop(0.85, "rgba(78,70,54,1)");
    gr.addColorStop(1, "rgba(60,62,52,1)");
    g.fillStyle = gr;
    const y0 = Math.min(pz(zTop), pz(zWater));
    g.fillRect(0, y0, W, Math.abs(pz(zTop) - pz(zWater)));
  }
  // Irregular bank line: grass tongues and bare earth bites.
  for (let i = 0; i < 160; i++) {
    const s = rand() < 0.5 ? -1 : 1;
    const x = (rand() - 0.5) * 2 * HALF_X;
    const z = s * (TERRAIN.bankOut + (rand() - 0.3) * 0.5);
    blob(x, z, 0.3 + rand() * 0.5, rand() < 0.5 ? "#6f8549" : "#7a6c50", 0.45);
  }
  // Final grade: pull saturation down a touch so the field reads weathered, not toy-like.
  g.save();
  g.globalCompositeOperation = "saturation";
  g.globalAlpha = 0.18;
  g.fillStyle = "#808080";
  g.fillRect(0, 0, W, H);
  g.restore();
  // River bed (seen through shallow water near the edges).
  g.fillStyle = "#3e4a44";
  g.fillRect(0, pz(-1.12), W, pz(1.12) - pz(-1.12));

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/** Muted teal water: darker centre, lighter edge band, sparse flow streaks. Scrolled along x. */
export function waterTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 64;
  const g = c.getContext("2d")!;
  const gr = g.createLinearGradient(0, 0, 0, 64);
  // Authored darker than the AD swatch: daylight + hemisphere fill lift it back to ~#4D91A0 on screen.
  gr.addColorStop(0, "#5f8d8c");
  gr.addColorStop(0.1, "#3a7380");
  gr.addColorStop(0.5, "#2c6170");
  gr.addColorStop(0.9, "#3a7380");
  gr.addColorStop(1, "#5f8d8c");
  g.fillStyle = gr;
  g.fillRect(0, 0, 512, 64);
  const rand = seeded(5);
  for (let i = 0; i < 46; i++) {
    g.strokeStyle = `rgba(170,205,200,${0.08 + rand() * 0.16})`;
    g.lineWidth = 1 + rand();
    const x = rand() * 512;
    const y = 8 + rand() * 48;
    const w = 16 + rand() * 50;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + w / 2, y - 1.5, x + w, y);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}
