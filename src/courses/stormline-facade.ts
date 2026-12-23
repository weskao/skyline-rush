import type { MeshStandardMaterial } from 'three';

/** Static window lights and seams on opaque tower faces, without overlays, textures or additional draws. */
export function addStormlineFacade(material: MeshStandardMaterial, enabled: { value: number }, canopySoffit = false, streetFrontage = false): void {
  material.customProgramCacheKey = () => 'stormline-tower-facade-v3' +
    (canopySoffit ? '-canopy' : '') + (streetFrontage ? '-street-frontage' : '');
  material.onBeforeCompile = shader => {
    shader.uniforms.atlasStormFacadeEnabled = enabled;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 atlasStormFacade;
        varying vec4 atlasFacadeCoords;
        varying float atlasFacadeSeed;
      `)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float columns = normal.x > 0.5 ? atlasStormFacade.x : abs(atlasStormFacade.x);
        atlasFacadeCoords = vec4(uv, vec2(columns, atlasStormFacade.y) * (1.0 - abs(normal.y)));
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
        if (atlasStormFacadeEnabled > 0.5 && abs(atlasFacadeCoords.z) > 0.5) {
          vec2 facadeUv = atlasFacadeCoords.xy;
          vec2 facadeSize = vec2(abs(atlasFacadeCoords.z), atlasFacadeCoords.w);
          vec2 grid = facadeUv * facadeSize;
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
          ${streetFrontage ? `
          // Amber storefront lintels and teal curtain-wall service strips,
          // anchored in building floors rather than repeated on every window.
          float profile = fract(seed * 0.371);
          float floors = grid.y;
          float lowerLintel = abs(floors - (1.9 + 0.8 * profile));
          float upperLintel = abs(floors - (3.7 + profile * 1.45));
          float edgeY = clamp(pixel.y, 0.016, 0.33);
          float podiumTrim = (1.0 - smoothstep(0.09, 0.14 + edgeY, lowerLintel))
            + (1.0 - smoothstep(0.075, 0.12 + edgeY, upperLintel)) * 0.82;
          float storefrontWidth = 1.0 - smoothstep(0.20 + 0.1 * profile, 0.47, abs(facadeUv.x - 0.5));
          float atlasPodiumBelt = podiumTrim * storefrontWidth * mix(0.25, 1.0, step(0.48, profile));
          float serviceX = mix(0.22, 0.78, step(0.50, profile));
          float edgeX = clamp(pixel.x / atlasFacadeCoords.z, 0.001, 0.03);
          float atlasGlazingSpine = (1.0 - smoothstep(0.012, 0.026 + edgeX, abs(facadeUv.x - serviceX)))
            * smoothstep(0.14, 0.24, facadeUv.y) * (1.0 - smoothstep(0.83, 0.94, facadeUv.y))
            * mix(0.35, 0.95, 1.0 - step(0.48, profile));
          lighted *= 1.0 - 0.58 * clamp(atlasPodiumBelt + atlasGlazingSpine, 0.0, 1.0);
          totalEmissiveRadiance += strength * (vec3(0.82, 0.30, 0.065) * atlasPodiumBelt
            + vec3(0.047, 0.45, 0.57) * atlasGlazingSpine);
          ` : ''}
          if (atlasFacadeCoords.z < -0.5) {
            // A single service entrance in the lower two stories of the marked approach face.
            // Keep its highlight inside the doorway, not across the tower.
            float horizontal = abs(facadeUv.x - 0.51);
            float edgeX = clamp(pixel.x / facadeSize.x, 0.001, 0.04);
            float edgeY = clamp(pixel.y, 0.03, 0.30);
            float jamb = 1.0 - smoothstep(0.17, 0.21 + edgeX, horizontal);
            float opening = jamb * smoothstep(0.32, 0.44 + edgeY, grid.y)
              * (1.0 - smoothstep(1.95, 2.14 + edgeY, grid.y));
            float serviceLamp = (1.0 - smoothstep(0.115, 0.153 + edgeX, horizontal))
              * (1.0 - smoothstep(0.08, 0.16 + edgeY, abs(grid.y - 1.86)));
            lighted *= 1.0 - 0.88 * opening;
            totalEmissiveRadiance += strength * (vec3(0.22, 0.10, 0.028) * opening
              + vec3(0.78, 0.30, 0.056) * serviceLamp);
          }
          float frameLight = 0.015 * (1.0 - border.x) + 0.006 * (1.0 - border.y);
          totalEmissiveRadiance += strength * (windowHue * (1.0-border.x) * (1.0-border.y) * lighted
            + vec3(0.29,0.43,0.61) * frameLight);
        }
      `)
      // Street lamps and the key light burned a white patch over the windows, and the sky's reflection turned whole
      // sides white. Keep the sheen, not the glare; window light is emissive and stays as it is.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        if (atlasStormFacadeEnabled > 0.5 && abs(atlasFacadeCoords.z) > 0.5) {
          float facadeGlare = max(reflectedLight.directSpecular.r,
            max(reflectedLight.directSpecular.g, reflectedLight.directSpecular.b));
          reflectedLight.directSpecular *= min(1.0, 0.09 / max(facadeGlare, 0.0001));
          float facadeSky = max(reflectedLight.indirectSpecular.r,
            max(reflectedLight.indirectSpecular.g, reflectedLight.indirectSpecular.b));
          reflectedLight.indirectSpecular *= min(1.0, 0.09 / max(facadeSky, 0.0001));
        }
      `);
  };
}
