/** Generates a pipeline test GLB (greybox Strv 121 hull + named turret/barrel nodes),
 * deliberately authored at 10x scale and facing -X, to exercise fitting and fallback. */
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { writeFileSync } from "node:fs";
import { tankStrv121 } from "../apps/client/src/game/models.ts";

(globalThis as any).FileReader = class {
  result: ArrayBuffer | string | null = null;
  onloadend: (() => void) | null = null;
  readAsArrayBuffer(b: Blob) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.(); }); }
  readAsDataURL(b: Blob) { b.arrayBuffer().then((r) => { this.result = "data:application/octet-stream;base64," + Buffer.from(r).toString("base64"); this.onloadend?.(); }); }
};
const root = new THREE.Group(); root.name = "strv121_test";
const hull = new THREE.Mesh(tankStrv121(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, color: 0xd8e0ff }));
hull.name = "hull"; root.add(hull);
const turret = new THREE.Group(); turret.name = "turret"; turret.position.set(0, 1.0, -0.2); root.add(turret);
const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.2, 8).rotateX(Math.PI / 2).translate(0, 0, 2.9), new THREE.MeshStandardMaterial({ color: 0xff3333 }));
barrel.name = "barrel"; turret.add(barrel);
root.scale.setScalar(10); root.rotation.y = -Math.PI / 2;
const wrap = new THREE.Group(); wrap.add(root);
const buf = (await new GLTFExporter().parseAsync(wrap, { binary: true })) as ArrayBuffer;
writeFileSync(process.argv[2] ?? "strv121_test.glb", Buffer.from(buf));
console.log("bytes", buf.byteLength);
