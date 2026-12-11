import { MathUtils } from 'three';
import type { VfxQuality } from '../vfx-settings.ts';

const smooth=MathUtils.smoothstep;

export function duneCrestSpan(metres:number) {
  return smooth(metres,5610,5880)*(1-smooth(metres,6420,6770));
}

/** Stay on the off-road left face. The airborne corridor gets its own fade. */
export function duneCrestBank(span:number,outside:number,across:number) {
  return span*smooth(-across,22,42)*smooth(outside,19,33)*(1-smooth(outside,102,128));
}

export function duneCrestQuality(quality:VfxQuality) {
  return quality==='low'?0:quality==='medium'?.68:1;
}

export const DUNE_CREST_SHALE = `
        if(atlasDuneCrest > 0.) {
          // Integer harmonics repeat per 192 m tile. On-screen derivatives
          // muffle grains at the horizon instead of turning them into sparkles.
          vec2 shaleField=vDuneBasinPos.xz*.03272492347;
          float crossbed=sin(shaleField.x*7.+shaleField.y*3.)+.46*cos(shaleField.y*5.-shaleField.x*2.);
          float shalePhase=shaleField.x*63.+shaleField.y*39.+1.6*crossbed;
          float fine=1.-smoothstep(.34,2.4,fwidth(shalePhase));
          if(vDuneCrestShale>0.) {
            float slab=smoothstep(-.46,.64,crossbed);
            float grit=(.5+.5*sin(shalePhase))*(.5+.5*cos(shaleField.x*31.-shaleField.y*47.));
            float exposed=vDuneCrestShale*atlasDuneCrest;
            float blend=exposed*(.50*slab+.38*fine*grit);
            diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.60,.42,.33),blend);
            diffuseColor.rgb+=exposed*slab*fine*grit*vec3(.051,.031,.016);
          }
        }
`;
