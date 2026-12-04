/**
 * River water (Battle Art Direction v0.1: "one muted teal strip, stable bank outline, two low-cost
 * scrolling layers, edge highlight"; no refraction/reflection passes).
 *
 * A MeshLambertMaterial patched with onBeforeCompile, so it keeps scene lighting and receives
 * shadows. The procedural colour replaces the texture lookup:
 *  - depth tint: darker teal mid-channel, lighter shallow water toward both banks,
 *  - two value-noise layers scrolling at different speeds/angles drive soft flow streaks,
 *  - broken foam line along the banks, breathing slowly,
 *  - small sun glints added as emissive (cheap, no reflection probe).
 * Presentation only.
 */
import * as THREE from "three";

export interface WaterHandles {
  material: THREE.MeshLambertMaterial;
  update(timeSec: number): void;
  dispose(): void;
}

const NOISE = /* glsl */ `
float wHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float wNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), u.x), mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float wFbm(vec2 p) { return 0.6 * wNoise(p) + 0.3 * wNoise(p * 2.1 + 3.7) + 0.1 * wNoise(p * 4.3 - 1.3); }
`;

/** `width` = river plane depth across (metres), used to keep noise isotropic. */
export function createWater(width: number): WaterHandles {
  // A 1×1 white texture only so three.js emits the UV varying (vMapUv) we read below.
  const dummy = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  dummy.needsUpdate = true;
  const material = new THREE.MeshLambertMaterial({ map: dummy });
  const uniforms = {
    uTime: { value: 0 },
    uWidth: { value: width },
    uDeep: { value: new THREE.Color("#1b3f47") },
    uShallow: { value: new THREE.Color("#355f63") },
    uEdge: { value: new THREE.Color("#6a8c86") },
    uFoam: { value: new THREE.Color("#c9d3cb") },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform float uTime; uniform float uWidth;
uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uEdge; uniform vec3 uFoam;
${NOISE}
float wGlint;`,
      )
      .replace(
        "#include <map_fragment>",
        `{
  // vMapUv: x along the river (repeat-scaled), y across 0..1.
  vec2 w = vec2(vMapUv.x * 9.0, vMapUv.y * uWidth);
  float across = abs(vMapUv.y - 0.5) * 2.0;           // 0 mid-channel .. 1 at the banks
  float t = uTime;
  vec2 p1 = w * vec2(0.55, 1.6) + vec2(t * 0.35, 0.0);
  vec2 p2 = w * vec2(1.1, 2.4) + vec2(t * 0.62, t * 0.05);
  float n1 = wFbm(p1);
  float n2 = wFbm(p2 + n1 * 0.8);
  float streak = smoothstep(0.55, 0.85, n2) * (1.0 - across * 0.6);
  float depth = smoothstep(0.15, 0.95, across);
  vec3 col = mix(uDeep, uShallow, depth + (n1 - 0.5) * 0.18);
  col = mix(col, uEdge, smoothstep(0.78, 0.97, across) * 0.55);
  col += streak * 0.06;
  // Broken foam along the bank line, slowly breathing.
  float foamN = wNoise(vec2(w.x * 2.2 + t * 0.2, t * 0.3));
  float foam = smoothstep(0.86, 0.97, across + (foamN - 0.5) * 0.12 + sin(t * 0.8 + w.x) * 0.01);
  col = mix(col, uFoam, foam * 0.75);
  diffuseColor.rgb *= col;
  // Sparse sun glints: product of the two layers, thresholded hard.
  wGlint = smoothstep(0.86, 0.95, n1 * n2 * 1.55) * (1.0 - depth * 0.5) * (1.0 - foam);
}`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
totalEmissiveRadiance += vec3(0.55, 0.62, 0.6) * wGlint;`,
      );
  };
  // Distinct program cache key (otherwise three may reuse a plain Lambert program).
  material.customProgramCacheKey = () => "warline-water-v1";
  return {
    material,
    update(timeSec: number) {
      uniforms.uTime.value = timeSec;
    },
    dispose() {
      dummy.dispose();
      material.dispose();
    },
  };
}
