import type { MeshStandardMaterial } from 'three';

/** Static window lights and seams on opaque tower faces, without overlays, textures or additional draws. */
export function addStormlineFacade(material: MeshStandardMaterial, enabled: { value: number }): void {
  material.customProgramCacheKey = () => 'stormline-tower-facade-v1';
  material.onBeforeCompile = shader => {
    shader.uniforms.atlasStormFacadeEnabled = enabled;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 atlasStormFacade;
        varying vec4 atlasFacadeCoords;
        varying float atlasFacadeSeed;
      `)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        atlasFacadeCoords = vec4(uv, atlasStormFacade.xy * (1.0 - abs(normal.y)));
        atlasFacadeSeed = atlasStormFacade.z;
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 atlasFacadeCoords;
        varying float atlasFacadeSeed;
        uniform float atlasStormFacadeEnabled;
      `)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // The shared box batch also holds yard steel, encoded as a zero facade size.
        if (atlasStormFacadeEnabled > 0.5 && atlasFacadeCoords.z > 0.5) {
          vec2 facadeUv = atlasFacadeCoords.xy;
          vec2 grid = facadeUv * atlasFacadeCoords.zw;
          vec2 pixel = fwidth(grid);
          vec2 cell = floor(grid);
          vec2 pane = abs(fract(grid) - 0.5);
          vec2 border = smoothstep(vec2(0.28, 0.21) - pixel, vec2(0.34, 0.27) + pixel, pane);
          float fogFade = 1.0 - smoothstep(145.0, 440.0, length(vViewPosition));
          float footprint = 1.0 - smoothstep(0.21, 0.62, max(pixel.x, pixel.y));
          float strength = fogFade * footprint;
          float seed = atlasFacadeSeed * 37.0;
          float occupancy = fract(dot(cell + vec2(seed, seed * 0.63), vec2(0.73205,0.41421)));
          float shaft = 1.0 - smoothstep(0.12, 0.20, abs(facadeUv.x - (seed < 19.0 ? 0.78 : 0.22)));
          float lighted = smoothstep(0.63, 0.72, occupancy) * 0.56 + shaft * 0.38;
          vec3 windowHue = mix(vec3(0.59,0.27,0.076), vec3(0.031,0.35,0.58),
            clamp(shaft + step(0.78, occupancy), 0.0, 1.0));
          float frameLight = 0.015 * (1.0 - border.x) + 0.006 * (1.0 - border.y);
          totalEmissiveRadiance += strength * (windowHue * (1.0-border.x) * (1.0-border.y) * lighted
            + vec3(0.29,0.43,0.61) * frameLight);
        }
      `);
  };
}
