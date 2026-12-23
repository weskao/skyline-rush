import { Uint8BufferAttribute, type BufferGeometry, type MeshStandardMaterial } from 'three';
import type { VfxQuality } from '../vfx-settings.ts';

export const duneGravelLook = (quality: VfxQuality) => quality === 'low' ? 0 : quality === 'high' ? 1 : .7;

/** 1 along the pavement, 0 along the sand; stones and markers appended after the ribbon stay 0. */
export function setDuneGravelMask(geometry: BufferGeometry, ribbonVertices: number) {
  const mask = new Uint8Array(geometry.getAttribute('position').count);
  for (let i = 0; i < ribbonVertices; i += 4) mask[i + 1] = mask[i + 2] = 255;
  geometry.setAttribute('duneGravel', new Uint8BufferAttribute(mask, 1, true));
}

/** Broken gravel on the existing opaque shoulder: two sizes of stone over dark grit, fixed to the ground.
 *  The stones tilt the real normal, so the course's own lights shade them. */
export function applyDuneShoulderGravel(material: MeshStandardMaterial, strength: { value: number }) {
  material.customProgramCacheKey = () => 'dune-shoulder-gravel';
  material.onBeforeCompile = shader => {
    shader.uniforms.atlasDuneGravel = strength;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float duneGravel; varying vec3 vDuneGravel;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDuneGravel = vec3(position.xz, duneGravel);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vDuneGravel; uniform float atlasDuneGravel;
float gravelHash(float i, float j) {
  float a = fract(i * .1031), b = fract(j * .1031), k = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33);
  return fract((a + b + 2.0 * k) * (a + k));
}
float gravelPatch(float x, float y) {
  float i = floor(x), j = floor(y), u = x - i, v = y - j;
  u = u * u * (3.0 - 2.0 * u); v = v * v * (3.0 - 2.0 * v);
  return mix(mix(gravelHash(i, j), gravelHash(i + 1.0, j), u), mix(gravelHash(i, j + 1.0), gravelHash(i + 1.0, j + 1.0), u), v);
}
// xy: how the stone's face leans, z: how much of it covers this point, w: its own tone.
vec4 gravelStone(vec2 p, float share) {
  vec2 cell = floor(p);
  float seed = gravelHash(cell.x, cell.y), turn = seed * 6.2832, radius = .20 + .22 * gravelHash(cell.y + 7.0, cell.x);
  vec2 jitter = vec2(gravelHash(cell.x + 19.0, cell.y), gravelHash(cell.x, cell.y + 31.0)) - .5;
  vec2 lean = fract(p) - .5 - jitter * (1.0 - 2.0 * radius);
  vec2 local = vec2(cos(turn) * lean.x + sin(turn) * lean.y, cos(turn) * lean.y - sin(turn) * lean.x) * vec2(1.0, 1.35);
  float reach = max(length(local), max(abs(local.x), abs(local.y)) * 1.18) / radius;
  float cover = (1.0 - smoothstep(.78, 1.0, reach)) * step(gravelHash(cell.x + 43.0, cell.y + 5.0), share);
  return vec4(lean / radius, cover, seed);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 gravelLean = vec2(0.0);
        if (atlasDuneGravel * vDuneGravel.z > .001) {
          vec2 ground = vDuneGravel.xy;
          vec2 turned = vec2(ground.x * .819 + ground.y * .574, ground.y * .819 - ground.x * .574);
          float footprint = max(length(dFdx(ground)), length(dFdy(ground)));
          float patches = .62 * gravelPatch(ground.x * .19, ground.y * .19) + .38 * gravelPatch(ground.x * .71, ground.y * .71);
          float bed = atlasDuneGravel * smoothstep(.02, .42, vDuneGravel.z + (patches - .5) * .7);
          float fine = 1.0 - smoothstep(.10, .34, footprint), coarse = 1.0 - smoothstep(.26, .85, footprint);
          vec4 small = gravelStone(turned * 3.1, .82), large = gravelStone(ground * 1.17, .46);
          small.z *= fine * (1.0 - large.z); large.z *= coarse;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.215, .124, .073) * (.82 + .36 * patches), bed * .72);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.150, .092, .062), vec3(.420, .262, .162), small.w), small.z * bed);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.128, .074, .050), vec3(.345, .196, .118), large.w), large.z * bed);
          gravelLean = (small.xy * small.z + large.xy * large.z) * bed * .62;
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + (viewMatrix * vec4(gravelLean.x, 0.0, gravelLean.y, 0.0)).xyz);`);
  };
}
