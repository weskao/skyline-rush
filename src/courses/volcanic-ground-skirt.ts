import * as THREE from 'three';
import { sampleVolcanicRoute } from './volcanic-crown.ts';
import { hasVolcanicLavaBanks } from './volcanic-lava-banks.ts';

// Deep enough that the chase camera never sees the foot: a lower road always hides it.
const STEP = 16, FLOOR = -240;
const SKIRT_NEAR = 500, SKIRT_FAR = 1560;
/** Right edges that hang over a flight branch stay open, in edge metres. */
const GAPS: Readonly<Record<string, readonly [number, number]>> = {
  'ground-1': [1120, 1400], 'ground-4': [360, 1260], 'ground-7': [1180, 1500],
};

/** Chunks stream in 1.58 km away. The wall has no height there and is full length well before it is near. */
export function volcanicSkirtMaterial<T extends THREE.Material>(material: T): T {
  material.customProgramCacheKey = () => 'volcanic-ground-skirt-v1';
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      if (uv.x < -.5) {
        float skirtAway = distance((modelMatrix * vec4(position, 1.0)).xz, cameraPosition.xz);
        transformed.y += uv.y * smoothstep(${SKIRT_NEAR}.0, ${SKIRT_FAR}.0, skirtAway);
      }`);
  };
  return material;
}

/** Solid flanks under both ground edges, packed into the opaque foundation draw. The wall hangs just inside the
 * rim and below the slope or the lava, so a higher road reads as a mountain instead of a floating slab. */
export function addVolcanicGroundSkirt(bed: THREE.BufferGeometry, edge: string, from: number, to: number, half: number): void {
  const positions = Array.from(bed.getAttribute('position').array), uvs = Array.from(bed.getAttribute('uv').array);
  const indices = Array.from(bed.index!.array), rows = Math.ceil((to - from) / STEP), gap = GAPS[edge];
  bed.userData.skirt = { vertex: positions.length / 3, index: indices.length };
  for (const side of [-1, 1]) {
    const [out, drop] = side < 0 ? [48.5, 19] : hasVolcanicLavaBanks(edge) ? [69.5, 22.8] : [57, 18.9];
    for (let i = 0; i <= rows; i++) {
      const s = from + (to - from) * i / rows, f = sampleVolcanicRoute(edge, s);
      // Uneven feet break the wall into facets; they only ever lean in under their own road.
      for (const lean of [0, 3 + Math.round(s) * 7 % 5 * 3]) positions.push(...f.point.map((v, k) =>
        lean && k === 1 ? FLOOR : v + side * f.right[k]! * (half + out - lean) - f.up[k]! * drop));
      // The rock has no map: x = -1 marks a foot, y is how far the shader may pull it back up.
      uvs.push(0, 0, -1, f.point[1] - f.up[1]! * drop + side * f.right[1]! * (half + out) - FLOOR);
      if (!i || (side > 0 && gap && s > gap[0] && s - STEP < gap[1])) continue;
      const v = positions.length / 3 - 4;
      indices.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  }
  bed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  bed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  bed.setIndex(indices);
  bed.userData.skirt.end = indices.length;
  bed.computeVertexNormals();
}
