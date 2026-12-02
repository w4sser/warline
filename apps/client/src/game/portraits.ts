/**
 * Card portraits rendered from the SAME procedural models used in the match (no stock art).
 * Done once at startup with a temporary renderer, then cached as data URLs.
 */
import * as THREE from "three";
import { CARDS } from "@warline/content";
import { UNIT_MODELS } from "./models.ts";
import { PAL } from "./palette.ts";

const cache = new Map<string, string>();

export function portraitFor(cardId: string): string | undefined {
  return cache.get(cardId);
}

export function renderPortraits(size = 200): void {
  const height = Math.round(size * 1.45);
  if (cache.size) return;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = height;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, alpha: false });
  } catch {
    return;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xe8f0ff, 0x56663f, 1.6));
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.0);
  sun.position.set(-3, 5, 4);
  scene.add(sun);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(6, 32).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: PAL.grass }));
  scene.add(ground);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const cam = new THREE.PerspectiveCamera(30, size / height, 0.1, 100);

  for (const card of CARDS) {
    const spec = UNIT_MODELS[card.id];
    let url: string;
    if (!spec || card.kind === "effect") {
      url = effectIcon(card.id, size, height);
    } else {
      const geo = spec.geometry();
      const mesh = new THREE.Mesh(geo, mat);
      const air = spec.altitude > 0;
      scene.background = new THREE.Color(air ? 0x9cc3df : 0xa9c6d8);
      ground.visible = !air;
      mesh.rotation.y = -0.7;
      scene.add(mesh);
      geo.computeBoundingSphere();
      const bs = geo.boundingSphere!;
      const r = bs.radius;
      const d = air ? 3.4 : 3.9;
      cam.position.set(r * d, r * (air ? 2.6 : 2.4) + bs.center.y, r * d);
      cam.lookAt(bs.center.x, bs.center.y, bs.center.z);
      renderer.render(scene, cam);
      url = canvas.toDataURL("image/png");
      scene.remove(mesh);
      geo.dispose();
    }
    cache.set(card.id, url);
  }
  renderer.dispose();
  renderer.forceContextLoss();
}

function effectIcon(cardId: string, size: number, height: number): string {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = height;
  const g = c.getContext("2d")!;
  const grd = g.createLinearGradient(0, 0, 0, size);
  grd.addColorStop(0, "#3a4a2e");
  grd.addColorStop(1, "#202820");
  g.fillStyle = grd;
  g.fillRect(0, 0, size, height);
  g.translate(0, (height - size) / 2);
  g.strokeStyle = "#e5e8e6";
  g.lineWidth = size * 0.05;
  g.lineCap = "round";
  if (cardId === "barrage") {
    // Artillery Barrage: three falling shells over a target ring.
    g.beginPath();
    g.ellipse(size / 2, size * 0.68, size * 0.34, size * 0.14, 0, 0, Math.PI * 2);
    g.stroke();
    for (const [x, y] of [[0.32, 0.3], [0.5, 0.2], [0.68, 0.32]] as const) {
      g.beginPath();
      g.moveTo(size * x, size * y);
      g.lineTo(size * (x - 0.04), size * (y + 0.22));
      g.stroke();
      g.beginPath();
      g.arc(size * (x - 0.05), size * (y + 0.27), size * 0.035, 0, Math.PI * 2);
      g.fillStyle = "#e5e8e6";
      g.fill();
    }
    return c.toDataURL("image/png");
  }
  // Covering Fire: forward chevrons over an area ring.
  g.beginPath();
  g.ellipse(size / 2, size * 0.62, size * 0.34, size * 0.16, 0, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 3; i++) {
    const y = size * (0.55 - i * 0.14);
    g.beginPath();
    g.moveTo(size * 0.32, y);
    g.lineTo(size * 0.5, y - size * 0.1);
    g.lineTo(size * 0.68, y);
    g.stroke();
  }
  void cardId;
  return c.toDataURL("image/png");
}
