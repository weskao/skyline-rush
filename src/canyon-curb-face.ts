import type { MeshStandardMaterial } from 'three';
import { CANYON_NOISE_GLSL } from './canyon-road-wear.ts';

const WEAR=CANYON_NOISE_GLSL+`
  varying vec3 vAtlasCanyonCurbPoint; varying float vAtlasCanyonCurbBlock; uniform float atlasCanyonCurbFace;
`;

/** Three cast sections on each existing curb strip: amber marks, some whole painted blocks, chips and blown sand.
 * `row` is the absolute row of the first strip, so a block keeps its damage while the strips scroll past. */
export function installCanyonCurbFace(material: MeshStandardMaterial): (active: boolean, row: number) => void {
  const active={value:0}, first={value:0}, prepare=material.onBeforeCompile, key=material.customProgramCacheKey.call(material);
  material.customProgramCacheKey=()=>key+'|canyon-concrete-curb';
  material.onBeforeCompile=function(shader,renderer){
    prepare.call(this,shader,renderer);
    shader.uniforms.atlasCanyonCurbFace=active;
    shader.uniforms.atlasCanyonCurbRow=first;
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 vAtlasCanyonCurbPoint; varying float vAtlasCanyonCurbBlock; uniform float atlasCanyonCurbRow;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvAtlasCanyonCurbPoint = position;\nvAtlasCanyonCurbBlock = (atlasCanyonCurbRow + float(gl_InstanceID/2))*6. + float(gl_InstanceID%2)*3.;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\n'+WEAR)
      .replace('#include <color_fragment>',`#include <color_fragment>
        if(atlasCanyonCurbFace > .5) {
          vec3 p = vAtlasCanyonCurbPoint;
          float concreteCurbAlong = (p.z + .5) * 3.;
          float concreteCurbAA = min(fwidth(concreteCurbAlong),.19);
          float inside = fract(concreteCurbAlong);
          float concreteCurbJoint = 1.-smoothstep(.012,.036+concreteCurbAA,min(inside,1.-inside));
          float concreteCurbAmber = (1.-smoothstep(.045,.093+concreteCurbAA,abs(inside-.19)))
            * smoothstep(.055,.12,p.y) * (1.-smoothstep(.34,.45,p.y))
            * (1.-smoothstep(.07,.19,concreteCurbAA));
          float grit = .5+.5*sin(p.z*223.+p.y*57.)*sin(p.y*89.-p.z*31.);
          // The blue skylight cools the shaded face; the pigment carries the sandy concrete of the art.
          vec3 stone = vec3(.36,.262,.168) * (mix(.62,1.09,smoothstep(-.46,.43,p.y)) + .052*grit);
          // Metres along and up the block; every block has its own patch of the noise.
          float block = floor(vAtlasCanyonCurbBlock+.5) + min(floor(concreteCurbAlong),2.);
          vec2 q = vec2(inside*4.,(p.y+.5)*.76+(p.x+.5)*.55) + vec2(mod(block,97.)*5.,mod(block,61.)*3.);
          float near = 1.-smoothstep(.04,.17,concreteCurbAA);
          float patches = canyonNoise(q*1.7,1e5)*.62+canyonNoise(q*6.3,1e5)*.38;
          float painted = step(.72,canyonHash(vec2(mod(block,211.),7.)));
          float wornPaint = max(concreteCurbAmber,painted*smoothstep(-.47,-.3,p.y)) * mix(1.,smoothstep(.34,.5,patches),.85);
          stone = mix(stone,vec3(.58,.306,.025),wornPaint*.91);
          float arris = min(max((.5-p.y)*.76,(.5-abs(p.x))*.55),min(inside,1.-inside)*4.);
          float brokenEdge = near * smoothstep(0.,.03,canyonNoise(q*4.6+19.,1e5)*.3-.13-arris);
          stone = mix(stone,vec3(.168,.142,.115)*(.75+.5*canyonNoise(q*17.,1e5)),brokenEdge);
          float blownSand = (1.-smoothstep(-.5,-.08,p.y-.3*patches)) * .55;
          stone = mix(stone,vec3(.46,.235,.12),blownSand);
          diffuseColor.rgb = stone*(1.-.52*concreteCurbJoint);
        }
      `);
  };
  material.needsUpdate=true;
  return (on,row)=>{active.value=on?1:0;first.value=row;};
}
