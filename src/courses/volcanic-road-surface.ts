import * as THREE from 'three';

/** Shade the original opaque road, not a decal plane. Derivatives filter both
 * edge paint and short cracks at a distance, including a low racing camera. */
export function addVolcanicRoadSurface(material: THREE.MeshStandardMaterial): void {
  material.customProgramCacheKey = () => 'volcanic-road-surface-v1';
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 volcanicRoadUv;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvolcanicRoadUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 volcanicRoadUv;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 volcanicFootprint = fwidth(volcanicRoadUv);
        float volcanicMeters = volcanicRoadUv.y * 240.0;
        float volcanicSides = min(volcanicRoadUv.x, 1.0 - volcanicRoadUv.x);
        float volcanicRimDistance = abs(volcanicSides - .030);
        float volcanicWidth = max(.001, volcanicFootprint.x * .65);
        float volcanicEdge = 1.0 - smoothstep(.003, .003 + volcanicWidth, volcanicRimDistance);
        float volcanicCycle = abs(fract(volcanicMeters / 22.0 + .5) - .5);
        float volcanicSegment = 1.0 - smoothstep(.16, .16 + max(.01, volcanicFootprint.y * 7.0), volcanicCycle);
        float volcanicCenter = (1.0 - smoothstep(.002, .002 + volcanicWidth, abs(volcanicRoadUv.x - .5))) * volcanicSegment;
        float volcanicWear = sin(volcanicMeters * .42) * sin(volcanicMeters * .94 + volcanicRoadUv.x * 51.0);
        float volcanicPaint = max(volcanicEdge, volcanicCenter * .66) * (.80 + .11 * volcanicWear)
          * (1.0 - smoothstep(.008, .10, volcanicFootprint.x));
        float volcanicChips = sin(volcanicMeters * 1.71 + sin(volcanicRoadUv.x * 77.0) * 3.2);
        float volcanicGrain = 1.0 - smoothstep(.00045, .0025, volcanicFootprint.y);
        float volcanicCrust = smoothstep(.92, 1.0, volcanicChips) * volcanicGrain;
        diffuseColor.rgb *= 1.0 - volcanicCrust * (.12 + .23 * (1.0 - smoothstep(.01, .19, volcanicSides)));
        vec3 volcanicPaintColor = vec3(.61, .56, .49) * (1.0 - volcanicCrust * .35);
        diffuseColor.rgb = mix(diffuseColor.rgb, volcanicPaintColor, volcanicPaint);`);
  };
}
