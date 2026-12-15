import { MathUtils } from 'three';
import type { VfxQuality } from '../vfx-settings.ts';

export function duneDescentRockLook(metres:number,quality:VfxQuality) {
  if(quality==='low'||!Number.isFinite(metres))return 0;
  const approach=MathUtils.smoothstep(metres,2580,3100);
  const release=1-MathUtils.smoothstep(metres,5000,5500);
  const windcut=MathUtils.smoothstep(metres,270,520)*(1-MathUtils.smoothstep(metres,2740,3130));
  return Math.max(approach*release,.74*windcut)*(quality==='high'?.92:.63);
}

/** Reuse one mask channel: loose sand stays on the shared zero buffer. */
export function duneRockBeddingMask(sandstone:number,windcut:number,x=0,y=0,z=0):number {
  const frontRock=windcut>.36?.67*MathUtils.smoothstep(windcut,.36,.82):0;
  // The existing right-hand descent shelf (3.86–3.92 km). Let the lower
  // sandstone beds taper into the talus; do not change the ground surface.
  let bank=0;
  if(x>408&&x<456&&z>-2490&&z<-2386&&y>13&&y<40){
    const edge=MathUtils.smoothstep(x,408,428)*(1-MathUtils.smoothstep(x,444,456));
    const span=MathUtils.smoothstep(z,-2490,-2460)*(1-MathUtils.smoothstep(z,-2410,-2386));
    const toe=MathUtils.smoothstep(y,13,19)*(1-MathUtils.smoothstep(y,30,40));
    bank=.52*edge*span*toe;
  }
  return Math.round(255*Math.max(bank,frontRock,MathUtils.smoothstep(sandstone,.29,.80)));
}

/** Rock beds in the existing opaque escarpments: phase repeats at each 192 m
 * tile edge, but the uneven beds vary continuously with original relief. */
export const DUNE_DESCENT_STRATA = `
if (atlasDuneDescent > 0.) {
  vec3 bed = vDuneBasinPos;
  vec2 tile = bed.xz * .03272492347;
  float shear = sin(tile.x * 2. + tile.y) * .72
              + sin(tile.x * 3. - tile.y * 2.) * .32;
  float duneFacies = sin(bed.y * .137 + tile.x * 2. - tile.y);
  float duneBeddingPhase = bed.y * .35 + shear + .61 * duneFacies
                         + .19 * cos(bed.y * .241 + tile.y * 3.);
  // Compute derivatives in the uniform section, not behind a per-pixel mask.
  float duneBeddingAA = fwidth(duneBeddingPhase);
  if (vDuneDescentStrata > .001) {
    float groove = 1. - smoothstep(.055,.165 + min(duneBeddingAA,.14),
                                   abs(fract(duneBeddingPhase) - .44));
    float seamFade = 1. - smoothstep(.13,.48,duneBeddingAA);
    float pinch = sin(tile.x * 4. + tile.y * 3. + bed.y * .22)
                + .35 * cos(tile.x * 7. - 2. * tile.y - bed.y * .39);
    float duneFracturedBed = smoothstep(-.56,.78,pinch);
    float bench = .5 + .5 * sin(duneBeddingPhase * 3.141593 - .9*duneFacies);
    float iron = smoothstep(.21,.84,bench) * mix(.56,1.,duneFracturedBed);
    float grade = smoothstep(.035,.39,1. - clamp(vDuneUpright,0.,1.));
    float stamp = atlasDuneDescent * vDuneDescentStrata * (.36 + .64 * grade);
    vec3 sandstone = mix(vec3(.67,.54,.48),vec3(.46,.31,.29),iron * .66);
    diffuseColor.rgb *= mix(vec3(1.),sandstone,stamp);
    diffuseColor.rgb *= 1. - .22 * groove * seamFade * duneFracturedBed * stamp;
    diffuseColor.rgb += vec3(.050,.023,.012) * (1. - iron) * stamp;
  }
}
`;
