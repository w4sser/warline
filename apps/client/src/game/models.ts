/**
 * Procedural greybox "stylized military miniature" models (TECH-0/TECH-1 placeholders).
 * Each model is merged into ONE BufferGeometry with vertex colours so a unit costs ~1 draw call.
 * Silhouette intent follows the brief (hull/turret/track layout, wing planform, rotor), but these
 * are explicitly temporary until authored glTF assets replace them in TECH-6.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PAL } from "./palette.ts";

type Part = THREE.BufferGeometry;

export function colorize(g: Part, color: number): Part {
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color);
  const n = geo.getAttribute("position").count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  geo.deleteAttribute("uv");
  return geo;
}

function box(w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0, ry = 0, rx = 0): Part {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return colorize(g, color);
}

function cyl(rt: number, rb: number, h: number, color: number, seg = 8, x = 0, y = 0, z = 0, rotX = 0, rotZ = 0): Part {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  if (rotX) g.rotateX(rotX);
  if (rotZ) g.rotateZ(rotZ);
  g.translate(x, y, z);
  return colorize(g, color);
}

function sphere(r: number, color: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1): Part {
  const g = new THREE.IcosahedronGeometry(r, 1);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return colorize(g, color);
}

/** Wedge prism (trapezoid side profile extruded along X), for sloped glacis / turret faces. */
function wedge(w: number, hBack: number, hFront: number, d: number, color: number, x = 0, y = 0, z = 0): Part {
  const s = new THREE.Shape();
  s.moveTo(-d / 2, 0);
  s.lineTo(d / 2, 0);
  s.lineTo(d / 2, hFront);
  s.lineTo(-d / 2, hBack);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
  g.translate(0, 0, -w / 2);
  g.rotateY(-Math.PI / 2); // profile along Z (forward), width along X
  g.translate(x, y, z);
  return colorize(g, color);
}

/** Flat planform (in XZ) extruded thin in Y — wings, fins. Points are [x, z]. */
function plate(points: [number, number][], thickness: number, color: number, y = 0): Part {
  const s = new THREE.Shape();
  s.moveTo(points[0]![0], -points[0]![1]);
  for (const [x, z] of points.slice(1)) s.lineTo(x, -z);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: thickness, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  return colorize(g, color);
}

export function merge(parts: Part[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts, false)!;
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Camouflage blotches as thin raised plates on top surfaces (broad shapes, no texture noise). */
function blotches(spots: [number, number, number, number, number][], y: number, color: number): Part[] {
  return spots.map(([x, z, w, d, ry]) => box(w, 0.02, d, color, x, y, z, ry));
}

// Dimensions in metres at game scale (modest readability exaggeration; forward = +Z).
export function tankStrv121(): THREE.BufferGeometry {
  const P = PAL;
  return merge([
    // tracks + skirts
    box(0.42, 0.42, 3.0, P.rubber, -0.72, 0.22, 0),
    box(0.42, 0.42, 3.0, P.rubber, 0.72, 0.22, 0),
    box(0.46, 0.22, 2.9, P.natoGreen, -0.74, 0.42, 0.02),
    box(0.46, 0.22, 2.9, P.natoGreen, 0.74, 0.42, 0.02),
    // hull with sloped glacis
    box(1.5, 0.42, 2.3, P.natoGreen, 0, 0.55, -0.25),
    wedge(1.5, 0.42, 0.12, 0.75, P.natoGreen, 0, 0.34, 1.27),
    // Leopard 2A4 boxy turret, long barrel
    box(1.18, 0.42, 1.35, P.natoGreen, 0, 0.97, -0.2),
    wedge(1.18, 0.42, 0.3, 0.45, P.natoGreen, 0, 0.76, 0.67),
    box(0.5, 0.12, 0.5, P.oliveDark, 0.28, 1.24, -0.4), // commander sight
    cyl(0.07, 0.08, 2.3, P.metal, 6, 0, 0.98, 1.85, Math.PI / 2),
    cyl(0.1, 0.1, 0.3, P.oliveDark, 6, 0, 0.98, 1.0, Math.PI / 2),
    ...blotches([[-0.3, -0.6, 0.5, 0.7, 0.4], [0.35, 0.4, 0.4, 0.6, -0.5], [-0.2, 0.15, 0.35, 0.4, 0.2]], 1.19, P.camoBlack),
    ...blotches([[0.4, -0.9, 0.4, 0.6, 0.3], [-0.45, 0.7, 0.35, 0.5, -0.3]], 0.77, P.camoBrown),
  ]);
}

/** Tiger II (Henschel production turret): dark-yellow base with olive/red-brown stripes. */
export function tankTiger2(): THREE.BufferGeometry {
  const P = PAL;
  const dy = 0xb09a5e; // Dunkelgelb (approx.)
  const ol = 0x5d6838;
  const rb = 0x6e4a2e;
  return merge([
    // wide tracks + interleaved road-wheel band
    box(0.5, 0.5, 3.4, P.rubber, -0.82, 0.25, 0),
    box(0.5, 0.5, 3.4, P.rubber, 0.82, 0.25, 0),
    box(0.06, 0.34, 3.0, 0x4a4637, -1.08, 0.27, 0),
    box(0.06, 0.34, 3.0, 0x4a4637, 1.08, 0.27, 0),
    // long hull, sponsons over the tracks, steep upper glacis and lower nose
    box(1.95, 0.5, 2.55, dy, 0, 0.68, -0.32),
    wedge(1.95, 0.5, 0.1, 0.9, dy, 0, 0.43, 1.4),
    box(1.95, 0.1, 0.5, 0x8f7c4a, 0, 0.94, -1.35), // engine deck grille
    // turret set back: flat front, slab sides, long 88 with muzzle brake
    box(1.32, 0.5, 1.75, dy, 0, 1.18, -0.42),
    wedge(1.32, 0.5, 0.2, 0.35, dy, 0, 0.93, 0.62),
    box(0.3, 0.16, 0.3, 0x8f7c4a, -0.38, 1.5, -0.6), // cupola
    cyl(0.085, 0.1, 2.6, P.metal, 6, 0, 1.2, 1.95, Math.PI / 2),
    cyl(0.14, 0.14, 0.22, 0x3e3a30, 6, 0, 1.2, 3.3, Math.PI / 2),
    cyl(0.16, 0.16, 0.34, dy, 6, 0, 1.2, 0.75, Math.PI / 2), // mantlet
    // ambush stripes (olive + red-brown)
    ...blotches([[-0.45, -0.9, 0.35, 0.9, 0.6], [0.4, -0.1, 0.3, 0.8, 0.6], [-0.2, 0.7, 0.3, 0.6, 0.6]], 0.935, ol),
    ...blotches([[0.1, -1.0, 0.25, 0.7, 0.6], [-0.5, 0.2, 0.25, 0.6, 0.6]], 0.936, rb),
    ...blotches([[-0.3, -0.5, 0.3, 0.8, 0.6], [0.35, 0.1, 0.25, 0.6, 0.6]], 1.435, ol),
    ...blotches([[0.05, -0.9, 0.2, 0.5, 0.6]], 1.436, rb),
  ]);
}

export function ifvStrf9040(): THREE.BufferGeometry {
  const P = PAL;
  return merge([
    box(0.36, 0.38, 2.6, P.rubber, -0.66, 0.2, 0),
    box(0.36, 0.38, 2.6, P.rubber, 0.66, 0.2, 0),
    box(1.4, 0.6, 2.5, P.splinterGreen, 0, 0.66, -0.05),
    wedge(1.4, 0.6, 0.18, 0.55, P.splinterGreen, 0, 0.36, 1.45),
    // offset small turret + 40 mm gun
    box(0.82, 0.32, 0.9, P.splinterGreen, 0.1, 1.12, 0.1),
    cyl(0.05, 0.05, 1.2, P.metal, 6, 0.1, 1.14, 1.1, Math.PI / 2),
    box(1.2, 0.08, 0.5, P.splinterDark, 0, 0.98, -1.0), // rear troop hatch line
    ...blotches([[-0.35, -0.5, 0.5, 0.5, 0.7], [0.4, 0.5, 0.4, 0.6, -0.6]], 0.97, P.splinterDark),
    ...blotches([[0.3, -0.7, 0.4, 0.4, 0.2], [-0.3, 0.6, 0.35, 0.35, -0.2]], 0.975, P.splinterLight),
  ]);
}

export function aaGepard(): THREE.BufferGeometry {
  const P = PAL;
  return merge([
    box(0.4, 0.4, 2.8, P.rubber, -0.7, 0.21, 0),
    box(0.4, 0.4, 2.8, P.rubber, 0.7, 0.21, 0),
    box(1.45, 0.42, 2.6, P.germanOlive, 0, 0.58, 0),
    wedge(1.45, 0.42, 0.14, 0.5, P.germanOlive, 0, 0.37, 1.55),
    // big boxy turret with external twin cannons and rear search radar
    box(1.1, 0.62, 1.2, P.germanOlive, 0, 1.1, -0.15),
    box(0.14, 0.18, 0.5, P.oliveDark, -0.68, 1.15, 0.2),
    box(0.14, 0.18, 0.5, P.oliveDark, 0.68, 1.15, 0.2),
    cyl(0.045, 0.045, 1.5, P.metal, 6, -0.68, 1.15, 1.1, Math.PI / 2),
    cyl(0.045, 0.045, 1.5, P.metal, 6, 0.68, 1.15, 1.1, Math.PI / 2),
    cyl(0.03, 0.03, 0.45, P.metal, 6, 0, 1.6, -0.55),
    box(0.9, 0.36, 0.08, P.metal, 0, 1.9, -0.55, 0, -0.3), // radar dish (flat)
    sphere(0.16, P.metal, 0, 1.45, 0.48, 1, 1, 0.5), // tracking radar
    ...blotches([[-0.3, -0.4, 0.5, 0.5, 0.5], [0.35, 0.6, 0.4, 0.5, -0.4]], 0.8, P.camoBlack),
  ]);
}

export function jeepWillys(): THREE.BufferGeometry {
  const P = PAL;
  const wheel = (x: number, z: number) => cyl(0.22, 0.22, 0.18, P.rubber, 10, x, 0.22, z, 0, Math.PI / 2);
  return merge([
    wheel(-0.55, 0.62),
    wheel(0.55, 0.62),
    wheel(-0.55, -0.62),
    wheel(0.55, -0.62),
    box(1.0, 0.32, 1.9, P.jeepOd, 0, 0.5, 0),
    box(0.95, 0.18, 0.55, P.jeepOd, 0, 0.72, 0.62), // hood
    box(1.3, 0.08, 0.5, P.jeepOd, 0, 0.5, 0.62), // fenders
    box(1.3, 0.08, 0.5, P.jeepOd, 0, 0.5, -0.62),
    box(0.92, 0.36, 0.05, P.glass, 0, 0.95, 0.3, 0, -0.2), // windshield
    box(0.35, 0.12, 0.35, P.khaki, -0.22, 0.75, -0.15), // seats
    box(0.35, 0.12, 0.35, P.khaki, 0.22, 0.75, -0.15),
    sphere(0.12, P.helmet, -0.22, 1.05, -0.1),
    box(0.7, 0.08, 0.06, P.metal, 0, 0.62, 0.98), // grille bar
  ]);
}

function soldier(x: number, z: number, uniform: number, weaponLong = false): Part[] {
  return [
    cyl(0.12, 0.14, 0.5, uniform, 6, x, 0.42, z),
    sphere(0.11, PAL.skin, x, 0.76, z),
    sphere(0.14, PAL.helmet, x, 0.82, z, 1, 0.55, 1),
    cyl(0.06, 0.07, 0.34, uniform, 5, x - 0.06, 0.12, z),
    cyl(0.06, 0.07, 0.34, uniform, 5, x + 0.06, 0.12, z),
    box(0.04, 0.04, weaponLong ? 0.9 : 0.6, PAL.camoBlack, x + 0.12, 0.5, z + 0.25),
  ];
}

export function infantryGroup(kind: "rifle" | "antiarmor"): THREE.BufferGeometry {
  const uniform = kind === "rifle" ? PAL.khaki : PAL.olive;
  const pos: [number, number][] = kind === "rifle" ? [[-0.45, 0.35], [0.45, 0.35], [-0.2, -0.35], [0.5, -0.4], [0, 0.0]] : [[-0.35, 0.25], [0.4, 0.2], [0.0, -0.4]];
  const parts = pos.flatMap(([x, z]) => soldier(x, z, uniform, kind === "antiarmor"));
  if (kind === "antiarmor") {
    // shoulder-launched AT tubes, chunky for readability
    for (const [x, z] of pos) parts.push(cyl(0.08, 0.08, 0.95, PAL.oliveDark, 6, x - 0.14, 0.8, z, Math.PI / 2));
  }
  const g = merge(parts);
  // Readability exaggeration: infantry groups must read at ~24–36 px on a 390 px wide phone.
  g.scale(1.55, 1.55, 1.55);
  return g;
}

/** Low sandbag ring for a dug-in team (unit-local, pre-scale space). */
export function sandbagRing(): THREE.BufferGeometry {
  const parts: Part[] = [];
  for (let i = 0; i < 9; i++) {
    const a = -1.1 + (i / 8) * 2.2; // front arc
    parts.push(box(0.42, 0.2, 0.22, 0x9a8a62, Math.sin(a) * 0.95, 0.1, Math.cos(a) * 0.95, a));
  }
  const g = merge(parts);
  g.scale(1.55, 1.55, 1.55);
  return g;
}

/** Ksp 58 team: three soldiers, one MG on a bipod in front. */
export function mgTeam(): THREE.BufferGeometry {
  const pos: [number, number][] = [[-0.35, -0.2], [0.35, -0.25], [0, 0.35]];
  const parts = pos.flatMap(([x, z]) => soldier(x, z, PAL.splinterGreen));
  parts.push(box(0.09, 0.09, 1.0, PAL.camoBlack, 0, 0.62, 0.75), box(0.22, 0.18, 0.3, PAL.oliveDark, 0, 0.6, 0.35));
  const g = merge(parts);
  g.scale(1.55, 1.55, 1.55);
  return g;
}

/** RBS 70 team: operator at a tripod launcher plus a loader with a spare missile. */
export function rbs70Team(): THREE.BufferGeometry {
  const parts = [...soldier(-0.35, -0.1, PAL.splinterGreen), ...soldier(0.4, -0.3, PAL.splinterGreen)];
  parts.push(
    cyl(0.03, 0.03, 0.7, PAL.metal, 4, 0.05, 0.3, 0.25, 0.35),
    cyl(0.03, 0.03, 0.7, PAL.metal, 4, -0.15, 0.3, 0.1, -0.35),
    cyl(0.11, 0.11, 1.25, PAL.oliveDark, 8, 0, 0.78, 0.35, Math.PI / 2 - 0.45), // launch tube, raised
    box(0.22, 0.18, 0.22, PAL.camoBlack, 0, 0.72, 0.05), // sight
    cyl(0.09, 0.09, 1.0, PAL.oliveDark, 6, 0.55, 0.25, -0.1, Math.PI / 2), // spare round
  );
  const g = merge(parts);
  g.scale(1.55, 1.55, 1.55);
  return g;
}

/** Stridsbåt 90: low aluminium hull, bow ramp, wheelhouse, gun mounts. Sits at the waterline. */
export function boatStrb90(): THREE.BufferGeometry {
  const hull = 0x5d6650;
  const P = PAL;
  return merge([
    box(1.25, 0.32, 3.4, hull, 0, 0.12, -0.1),
    wedge(1.25, 0.32, 0.1, 0.6, hull, 0, -0.04, 1.75),
    box(1.0, 0.08, 0.5, 0x4b5341, 0, 0.32, 1.35), // bow ramp
    box(0.95, 0.42, 0.9, 0x6b7560, 0, 0.5, 0.45), // wheelhouse
    box(0.9, 0.1, 0.25, P.glass, 0, 0.62, 0.92),
    box(1.0, 0.32, 1.3, 0x626b56, 0, 0.42, -0.6), // troop compartment
    cyl(0.04, 0.04, 0.55, P.metal, 5, -0.3, 0.82, 0.6, Math.PI / 2), // twin HMG
    cyl(0.04, 0.04, 0.55, P.metal, 5, -0.18, 0.82, 0.6, Math.PI / 2),
    cyl(0.04, 0.04, 0.5, P.metal, 5, 0.35, 0.7, -1.2, Math.PI / 2), // aft MG
    box(0.06, 0.4, 0.06, P.metal, 0.3, 0.9, 0.3), // mast
  ]);
}

/** Hkp 4 (Vertol 107): long fuselage, raised rear pylon, two rotor heads. */
export function helicopterHkp4(): THREE.BufferGeometry {
  const g1 = 0x55603e;
  const P = PAL;
  return merge([
    box(0.95, 0.85, 3.6, g1, 0, 0.1, 0),
    sphere(0.48, g1, 0, 0.05, 1.85, 1, 0.9, 0.7), // nose
    box(0.8, 0.22, 0.4, P.glass, 0, 0.35, 1.9),
    box(0.6, 0.55, 0.9, g1, 0, 0.75, -1.45), // aft pylon
    box(0.45, 0.3, 0.6, g1, 0, 0.62, 1.4), // forward pylon
    box(1.15, 0.35, 1.2, 0x4a5436, 0, -0.25, -0.4), // sponsons
    cyl(0.08, 0.08, 0.25, P.metal, 6, 0, 0.88, 1.4),
    cyl(0.08, 0.08, 0.25, P.metal, 6, 0, 1.1, -1.45),
  ]);
}

export function helicopterHind(): THREE.BufferGeometry {
  const P = PAL;
  return merge([
    sphere(0.6, P.sovietGreen, 0, 0, 0.3, 0.9, 0.85, 2.2), // fuselage
    sphere(0.32, P.glass, 0, 0.2, 1.55, 0.8, 0.7, 0.9), // stepped cockpit
    sphere(0.28, P.glass, 0, 0.4, 1.05, 0.8, 0.7, 0.9),
    cyl(0.16, 0.26, 2.3, P.sovietGreen, 6, 0, 0.18, -1.9, Math.PI / 2), // tail boom
    box(0.08, 0.7, 0.55, P.sovietGreen, 0.06, 0.55, -2.9), // fin
    plate([[-1.5, 0.35], [1.5, 0.35], [1.5, -0.05], [-1.5, -0.05]], 0.06, P.oliveDark, -0.05), // stub wings
    box(0.18, 0.12, 0.5, P.metal, -1.35, -0.18, 0.15),
    box(0.18, 0.12, 0.5, P.metal, 1.35, -0.18, 0.15),
    cyl(0.12, 0.12, 0.3, P.metal, 6, 0, 0.72, 0.2), // rotor mast
    box(1.0, 0.25, 0.9, P.sovietGreen, 0, 0.55, 0.2), // engine deck
  ]);
}

export function rotorDisc(radius: number, blades = 5): THREE.BufferGeometry {
  const parts: Part[] = [];
  for (let i = 0; i < blades; i++) {
    const g = new THREE.BoxGeometry(radius, 0.025, 0.1);
    g.translate(radius / 2, 0, 0);
    g.rotateY((i / blades) * Math.PI * 2);
    parts.push(colorize(g, 0x3b3e36));
  }
  return merge(parts);
}

export function jetViggen(): THREE.BufferGeometry {
  const P = PAL;
  return merge([
    cyl(0.18, 0.28, 3.6, P.splinterGreen, 8, 0, 0, 0, Math.PI / 2),
    cyl(0.0, 0.18, 0.9, P.splinterGreen, 8, 0, 0, 2.25, Math.PI / 2),
    sphere(0.18, P.glass, 0, 0.18, 1.2, 0.8, 0.7, 1.6),
    plate([[0, 0.3], [1.55, -1.5], [1.55, -1.75], [-1.55, -1.75], [-1.55, -1.5]], 0.06, P.splinterGreen, -0.03), // main delta
    plate([[0, 1.25], [0.95, 0.55], [0.95, 0.42], [-0.95, 0.42], [-0.95, 0.55]], 0.05, P.splinterGreen, 0.05), // canards
    box(0.07, 0.9, 1.0, P.splinterGreen, 0, 0.5, -1.35, 0, 0), // fin
    ...blotches([[-0.7, -1.1, 0.5, 0.45, 0.6], [0.8, -1.25, 0.5, 0.4, -0.5], [0.3, 0.75, 0.3, 0.2, 0.3]], 0.05, P.splinterDark),
    ...blotches([[0.5, -0.7, 0.4, 0.35, 0.3], [-0.4, 0.65, 0.3, 0.2, -0.4]], 0.06, P.splinterLight),
  ]);
}

export function jetDraken(): THREE.BufferGeometry {
  const P = PAL;
  return merge([
    cyl(0.17, 0.26, 3.4, P.metal, 8, 0, 0, -0.1, Math.PI / 2),
    cyl(0.0, 0.17, 0.8, P.metal, 8, 0, 0, 2.0, Math.PI / 2),
    sphere(0.17, P.glass, 0, 0.17, 1.2, 0.8, 0.7, 1.6),
    // double delta
    plate([[0, 1.0], [0.55, -0.1], [1.45, -1.4], [1.45, -1.7], [-1.45, -1.7], [-1.45, -1.4], [-0.55, -0.1]], 0.06, P.metal, -0.03),
    box(0.07, 0.85, 0.9, P.metal, 0, 0.45, -1.35),
  ]);
}

export function bunker(): THREE.BufferGeometry {
  const P = PAL;
  return merge([
    box(1.7, 0.55, 1.5, P.concrete, 0, 0.28, 0),
    box(1.4, 0.22, 1.2, P.concreteLight, 0, 0.66, 0),
    box(1.2, 0.1, 0.06, P.camoBlack, 0, 0.45, 0.76), // firing slit
    ...[-0.6, 0, 0.6].map((x) => box(0.4, 0.25, 0.3, P.khaki, x, 0.12, 0.95)), // sandbags
  ]);
}

export function mineToken(): THREE.BufferGeometry {
  return merge([cyl(0.22, 0.26, 0.1, PAL.oliveDark, 10, -0.35, 0.05, 0.2), cyl(0.22, 0.26, 0.1, PAL.oliveDark, 10, 0.35, 0.05, -0.15), cyl(0.22, 0.26, 0.1, PAL.oliveDark, 10, 0.0, 0.05, -0.45)]);
}

/** A row/ring of chunky sandbags (two staggered courses). */
function sandbags(points: [number, number][], y = 0): Part[] {
  const out: Part[] = [];
  points.forEach(([x, z], k) => {
    out.push(sphere(0.2, PAL.khaki, x, y + 0.1, z, 1.25, 0.55, 0.85));
    if (k % 2 === 0) out.push(sphere(0.19, 0x9a8f62, x + 0.1, y + 0.27, z, 1.2, 0.5, 0.8));
  });
  return out;
}
const arc = (r: number, a0: number, a1: number, n: number, cx = 0, cz = 0): [number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / Math.max(1, n - 1);
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
  });

/** Team emblem plate: framed panel + a light chevron (ownership overlay, not national insignia). */
function emblem(team: number, w: number, h: number, x: number, y: number, z: number): Part[] {
  const chev = new THREE.Shape();
  const cw = w * 0.32;
  chev.moveTo(-cw, h * 0.14);
  chev.lineTo(0, -h * 0.12);
  chev.lineTo(cw, h * 0.14);
  chev.lineTo(cw, h * 0.02);
  chev.lineTo(0, -h * 0.26);
  chev.lineTo(-cw, h * 0.02);
  chev.closePath();
  const cg = new THREE.ShapeGeometry(chev).translate(x, y + h * 0.05, z + 0.055);
  const cg2 = new THREE.ShapeGeometry(chev).translate(x, y + h * 0.27, z + 0.055);
  return [box(w + 0.1, h + 0.1, 0.06, PAL.concreteDark, x, y, z - 0.01), box(w, h, 0.08, team, x, y, z), colorize(cg, 0xf2efe4), colorize(cg2, 0xf2efe4)];
}

export function hq(team: number): THREE.BufferGeometry {
  const P = PAL;
  return merge([
    // Plinth and stepped main block with sloped front armour.
    box(3.8, 0.35, 3.8, P.concreteDark, 0, 0.18, 0),
    box(3.3, 0.9, 3.1, P.concrete, 0, 0.8, -0.1),
    wedge(3.3, 0.9, 0.35, 0.55, P.concreteLight, 0, 0.35, 1.72),
    box(2.4, 0.7, 2.0, P.concreteLight, 0, 1.6, -0.35),
    box(1.4, 0.3, 1.2, P.concrete, 0.3, 2.1, -0.45),
    // Team-coloured corner bastions (readable ownership from the top-down camera).
    box(0.7, 1.15, 0.7, team, -1.55, 0.72, 1.2),
    box(0.7, 1.15, 0.7, team, 1.55, 0.72, 1.2),
    box(0.7, 0.9, 0.7, team, -1.55, 0.6, -1.4),
    box(0.7, 0.9, 0.7, team, 1.55, 0.6, -1.4),
    box(0.74, 0.1, 0.74, P.concreteDark, -1.55, 1.33, 1.2),
    box(0.74, 0.1, 0.74, P.concreteDark, 1.55, 1.33, 1.2),
    ...emblem(team, 1.1, 0.75, 0, 0.95, 1.5),
    // Radar dish on a mast, antennas.
    cyl(0.07, 0.09, 0.8, P.metal, 6, -0.6, 2.35, -0.6),
    sphere(0.5, P.concreteLight, -0.6, 2.85, -0.55, 1, 0.32, 1),
    cyl(0.03, 0.03, 1.6, P.metal, 5, 0.9, 2.75, -0.8),
    cyl(0.03, 0.03, 1.1, P.metal, 5, 1.15, 2.5, -0.4),
    // Lit windows + entrance steps + supply crates.
    box(0.5, 0.12, 0.06, 0xf2d98a, -0.75, 1.2, 1.36),
    box(0.5, 0.12, 0.06, 0xf2d98a, 0.75, 1.2, 1.36),
    box(1.1, 0.12, 0.5, P.concreteDark, 0, 0.06, 2.15),
    box(0.45, 0.32, 0.4, P.woodDark, -1.2, 0.16, 2.05),
    box(0.4, 0.28, 0.35, P.wood, -1.6, 0.14, 2.15),
    ...sandbags(arc(0.75, Math.PI * 0.15, Math.PI * 0.85, 6, 1.3, 1.95)),
  ]);
}

export function outpost(team: number): THREE.BufferGeometry {
  const P = PAL;
  return merge([
    box(2.4, 0.3, 2.4, P.concreteDark, 0, 0.15, 0),
    // Sloped-wall pillbox body.
    box(1.9, 0.7, 1.9, P.concrete, 0, 0.65, 0),
    wedge(1.9, 0.7, 0.2, 0.35, P.concreteLight, 0, 0.3, 1.12),
    box(1.5, 0.12, 1.5, P.concreteDark, 0, 1.06, 0),
    // Team-coloured roof trim: ownership readable from the top-down camera.
    box(1.62, 0.1, 0.2, team, 0, 1.08, 0.72),
    box(1.62, 0.1, 0.2, team, 0, 1.08, -0.72),
    box(0.2, 0.1, 1.24, team, 0.72, 1.08, 0),
    box(0.2, 0.1, 1.24, team, -0.72, 1.08, 0),
    // Rotating-gun turret silhouette (static) with barrel toward the river.
    cyl(0.48, 0.55, 0.42, P.concreteLight, 8, 0, 1.33, -0.05),
    box(0.16, 0.16, 0.95, P.metal, 0, 1.38, 0.55),
    box(0.5, 0.18, 0.2, P.concrete, 0, 1.6, -0.1),
    // Firing slit, team emblem, antenna, sandbags and crates.
    box(1.0, 0.12, 0.05, 0x1f2224, 0, 0.82, 0.96),
    ...emblem(team, 0.7, 0.42, 0, 0.5, 1.0),
    cyl(0.025, 0.025, 1.4, P.metal, 5, 0.65, 1.75, -0.55),
    box(0.35, 0.25, 0.3, P.woodDark, -0.85, 0.12, 1.4),
    ...sandbags(arc(1.45, Math.PI * 0.62, Math.PI * 0.95, 4)),
    ...sandbags(arc(1.45, Math.PI * 0.05, Math.PI * 0.38, 4)),
  ]);
}

export function conifer(): THREE.BufferGeometry {
  const P = PAL;
  return merge([
    cyl(0.12, 0.16, 0.6, P.trunk, 5, 0, 0.3, 0),
    cyl(0.0, 0.95, 1.3, P.pineDark, 7, 0, 1.15, 0),
    cyl(0.0, 0.75, 1.1, P.pine, 7, 0, 1.75, 0),
    cyl(0.0, 0.5, 0.9, P.pine, 7, 0, 2.3, 0),
  ]);
}

export function rock(): THREE.BufferGeometry {
  const g = new THREE.DodecahedronGeometry(0.7, 0);
  g.scale(1.2, 0.7, 1.0);
  return merge([colorize(g, PAL.rock)]);
}

export function teamRing(color: number, radius: number): THREE.BufferGeometry {
  const g = new THREE.RingGeometry(radius * 0.86, radius, 24);
  g.rotateX(-Math.PI / 2);
  return merge([colorize(g, color)]);
}

/**
 * Ownership badge: white-outlined diamond with a chevron. Own units point UP, enemy units point
 * DOWN (shape cue independent of colour, for colour-vision accessibility).
 */
export function chevron(color: number, own = true): THREE.BufferGeometry {
  const diamond = (r: number) => {
    const s = new THREE.Shape();
    s.moveTo(0, r);
    s.lineTo(r, 0);
    s.lineTo(0, -r);
    s.lineTo(-r, 0);
    s.closePath();
    return new THREE.ShapeGeometry(s);
  };
  const outer = colorize(diamond(0.42), 0xffffff);
  const inner = diamond(0.34);
  inner.translate(0, 0, 0.001);
  const c = new THREE.Shape();
  const d = own ? 1 : -1;
  c.moveTo(-0.2, -0.06 * d);
  c.lineTo(0, 0.12 * d);
  c.lineTo(0.2, -0.06 * d);
  c.lineTo(0.2, -0.15 * d);
  c.lineTo(0, 0.03 * d);
  c.lineTo(-0.2, -0.15 * d);
  c.closePath();
  const chev = new THREE.ShapeGeometry(c);
  chev.translate(0, 0, 0.002);
  const g = mergeGeometries([outer, colorize(inner, color), colorize(chev, 0xffffff)].map((x) => (x.index ? x.toNonIndexed() : x)), false)!;
  return g;
}

export interface ModelSpec {
  geometry: () => THREE.BufferGeometry;
  /** Hover height (air units). */
  altitude: number;
  /** Team ring radius / blob shadow radius. */
  footprint: number;
  rotor?: { radius: number; y: number; z: number };
  /** Second rotor (tandem helicopters). */
  rotor2?: { radius: number; y: number; z: number };
  /** Match-LOD scale so on-screen sizes hit the V01 pixel targets (tank 32–45 px at 390 px width). */
  scale?: number;
}

export const UNIT_MODELS: Record<string, ModelSpec> = {
  strv121: { geometry: tankStrv121, altitude: 0, footprint: 0.9, scale: 0.68 },
  tiger2: { geometry: tankTiger2, altitude: 0, footprint: 1.35, scale: 0.92 },
  strb90: { geometry: boatStrb90, altitude: -0.2, footprint: 1.0, scale: 0.68 },
  rbs70: { geometry: rbs70Team, altitude: 0, footprint: 0.68, scale: 0.82 },
  mg58: { geometry: mgTeam, altitude: 0, footprint: 0.68, scale: 0.82 },
  hkp4: { geometry: helicopterHkp4, altitude: 2.4, footprint: 1.0, scale: 0.68, rotor: { radius: 1.75, y: 1.05, z: 1.4 }, rotor2: { radius: 1.75, y: 1.3, z: -1.45 } },
  strf9040: { geometry: ifvStrf9040, altitude: 0, footprint: 0.82, scale: 0.68 },
  gepard: { geometry: aaGepard, altitude: 0, footprint: 0.85, scale: 0.68 },
  jeep: { geometry: jeepWillys, altitude: 0, footprint: 0.62, scale: 0.75 },
  rifle: { geometry: () => infantryGroup("rifle"), altitude: 0, footprint: 0.75, scale: 0.82 },
  antiarmor: { geometry: () => infantryGroup("antiarmor"), altitude: 0, footprint: 0.68, scale: 0.82 },
  hind: { geometry: helicopterHind, altitude: 2.6, footprint: 0.9, scale: 0.68, rotor: { radius: 1.9, y: 0.86, z: 0.2 } },
  viggen: { geometry: jetViggen, altitude: 4.2, footprint: 1.0, scale: 0.66 },
  draken: { geometry: jetDraken, altitude: 4.6, footprint: 0.95, scale: 0.66 },
  bunker: { geometry: bunker, altitude: 0, footprint: 1.1, scale: 0.9 },
  mines: { geometry: mineToken, altitude: 0, footprint: 1.2 },
  coverfire: { geometry: () => new THREE.BufferGeometry(), altitude: 0, footprint: 2.2 },
  barrage: { geometry: () => new THREE.BufferGeometry(), altitude: 0, footprint: 2.2 },
};
