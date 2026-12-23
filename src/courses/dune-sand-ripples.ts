import { MathUtils, type MeshStandardMaterial } from 'three';
import type { VfxQuality } from '../vfx-settings.ts';

/** Up to the stone ring; the final basin has its own banded rock floor. */
export const duneSandRippleLook = (metres: number, quality: VfxQuality) => quality === 'low' || !Number.isFinite(metres) ? 0
  : (1 - MathUtils.smoothstep(metres, 9500, 9861)) * (quality === 'high' ? 1 : .7);

/** Wind ripples and broken dark crust on the open sand of the existing opaque terrain material.
 *  Whole harmonics of the 192 m tile keep the edges continuous; there is no scene time, so nothing moves.
 *  The ripples tilt the real normal, so the low sun shades them. */
export function applyDuneSandRipples(material: MeshStandardMaterial, strength: { value: number }) {
  const previous = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '-ripples';
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.atlasDuneRipple = strength;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float atlasDuneRipple; vec2 duneRippleLean = vec2(0.0);')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (atlasDuneRipple > 0.) {
          vec2 q = vDuneBasinPos.xz * .03272492347;
          float loose = atlasDuneRipple * (1. - smoothstep(.26, .48, 1. - clamp(vDuneUpright, 0., 1.)));
          #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
            loose *= 1. - smoothstep(.06, .20, vColor.r - vColor.g);
          #endif
          float bow = 1.9 * sin(3. * q.y + 2. * q.x) + 1.1 * sin(5. * q.x - 4. * q.y) + .7 * sin(9. * q.y + 7. * q.x);
          float gust = .35 + .65 * smoothstep(-.55, .6, sin(4. * q.x + 3. * q.y + 1.3 * sin(5. * q.y - 2. * q.x)));
          float fine = 71. * q.x + 58. * q.y + 2.2 * bow, broad = 23. * q.x + 19. * q.y + bow;
          float fineSeen = 1. - smoothstep(.5, 1.9, fwidth(fine)), broadSeen = 1. - smoothstep(.5, 1.9, fwidth(broad));
          float plates = sin(11. * q.x + 6. * q.y + 1.4 * sin(7. * q.y)) * sin(9. * q.y - 5. * q.x + 1.2 * sin(8. * q.x))
            + .20 * sin(37. * q.x + 23. * q.y) * sin(41. * q.y - 29. * q.x);
          float crust = smoothstep(.40, .56, plates), rim = crust * (1. - smoothstep(.56, .70, plates));
          float ripple = loose * gust * (1. - .8 * crust);
          float shade = .6 * fineSeen * sin(fine + .5 * sin(fine)) + .7 * broadSeen * sin(broad + .5 * sin(broad));
          diffuseColor.rgb *= 1. + ripple * shade * vec3(.075, .095, .12);
          diffuseColor.rgb *= mix(vec3(1.), vec3(.80, .67, .59) - .12 * rim, loose * crust);
          duneRippleLean = ripple * vec2(.774, .633) * (.17 * fineSeen * cos(fine) + .15 * broadSeen * cos(broad));
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal - (viewMatrix * vec4(duneRippleLean.x, 0., duneRippleLean.y, 0.)).xyz);`);
  };
}
