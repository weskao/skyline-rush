import * as THREE from 'three';

/** Shade the original opaque road, not a decal plane. Derivatives filter both
 * edge paint and short cracks at a distance, including a low racing camera. */
export function addVolcanicRoadSurface(material: THREE.MeshStandardMaterial) {
  const gleam = {value:0};
  material.customProgramCacheKey = () => 'volcanic-road-surface-v2';
  material.onBeforeCompile = shader => {
    shader.uniforms.volcanicRoadGleam = gleam;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 volcanicRoadUv;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvolcanicRoadUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 volcanicRoadUv; uniform float volcanicRoadGleam;')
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
        diffuseColor.rgb = mix(diffuseColor.rgb, volcanicPaintColor, volcanicPaint);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (volcanicRoadGleam > 0.0) {
          float vgm=volcanicRoadUv.y*240.0;
          float valley=smoothstep(6050.,6380.,vgm)*(1.-smoothstep(10980.,11390.,vgm));
          float mouth=1.-smoothstep(1420.,2080.,vgm);
          float side=smoothstep(0.,.34,volcanicRoadUv.x-.64);
          float sheen=1.-clamp(dot(normal, normalize(vViewPosition)),0.,1.);
          float spill=.57+.25*sin(vgm*.073)+.13*sin(vgm*.147+volcanicRoadUv.x*10.);
          totalEmissiveRadiance += vec3(.13,.036,.006)*spill*side*sheen*sheen*max(valley,mouth);
        }`);
  };
  return (on: boolean) => { gleam.value = +on; };
}
