import type { MeshStandardMaterial } from 'three';

/** Static window lights and seams on opaque tower faces, without overlays, textures or additional draws. */
export function addStormlineFacade(material: MeshStandardMaterial, enabled: { value: number }, canopySoffit = false): void {
  material.customProgramCacheKey = () => 'stormline-tower-facade-v1' + (canopySoffit ? '-canopy' : '');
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
        atlasFacadeSeed = ${canopySoffit
          ? 'atlasStormFacade.z >= 0. || normal.y < -.5 ? atlasStormFacade.z : 0.'
          : 'atlasStormFacade.z'};
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 atlasFacadeCoords;
        varying float atlasFacadeSeed;
        uniform float atlasStormFacadeEnabled;
      `)
      .replace('#include <color_fragment>', `#include <color_fragment>` + (canopySoffit ? `
        float atlasCanopySoffitInsert = 0.;
        if (atlasStormFacadeEnabled > 0.5 && atlasFacadeSeed < -.5) {
          // Local box UVs on the existing downward face; no roof-top or tower changes.
          vec2 uvCanopy = atlasFacadeCoords.xy;
          float across = abs(uvCanopy.x-.5);
          float bay = abs(fract(uvCanopy.y*3.)-.5);
          vec2 footprint = clamp(fwidth(vec2(uvCanopy.x,uvCanopy.y*3.)),vec2(.005),vec2(.2));
          float fade = 1.-smoothstep(72.,170.,length(vViewPosition));
          float trim = (1.-smoothstep(.29,.33+footprint.x,across))
            *(1.-smoothstep(.17,.205+footprint.y,bay))*fade;
          atlasCanopySoffitInsert = (1.-smoothstep(.205,.237+footprint.x,across))
            *(1.-smoothstep(.084,.119+footprint.y,bay))*fade;
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.032,.028,.022),.82*trim);
        }
      ` : ''))
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${canopySoffit ? 'totalEmissiveRadiance += vec3(.75,.34,.08)*atlasCanopySoffitInsert;' : ''}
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
