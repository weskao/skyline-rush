import type { MeshStandardMaterial } from 'three';

/** Damp mottled banks, anchored before floating-origin translation. No texture
 * or second material; fade fine surface grain when it becomes sub-pixel. */
export function setupMonsoonGroundPatina(material: MeshStandardMaterial) {
  const active = { value: 0 };
  const original = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '|monsoon-ground-v1';
  material.onBeforeCompile = function (shader, renderer) {
    original.call(this, shader, renderer);
    shader.uniforms.monsoonGroundMix = active;
    shader.vertexShader = 'varying vec3 vMonsoonGround; varying float vMonsoonGroundUp;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vMonsoonGround=position;
        vMonsoonGroundUp=abs(normal.y);
      `);
    shader.fragmentShader = 'uniform float monsoonGroundMix; varying vec3 vMonsoonGround; varying float vMonsoonGroundUp;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        if (monsoonGroundMix > 0.0) {
          vec2 q=mat2(.8,-.6,.6,.8)*vMonsoonGround.xz;
          vec2 monsoonCells=q*vec2(2.35,2.95);
          vec2 monsoonAA=fwidth(monsoonCells);
          float fine=sin(monsoonCells.x+.8*sin(monsoonCells.y))*sin(monsoonCells.y);
          fine*=1.-smoothstep(.16,1.72,max(monsoonAA.x,monsoonAA.y));
          float monsoonPatch=sin(q.x*.161+.52*sin(q.y*.21))*sin(q.y*.113);
          float wet=1.-smoothstep(-.25,.58,monsoonPatch+fine*.19);
          float bank=smoothstep(.60,.86,vMonsoonGroundUp)*monsoonGroundMix;
          vec3 damp=mix(vec3(.76,.84,.72),vec3(1.31,1.42,1.16),wet);
          diffuseColor.rgb*=mix(vec3(1.),damp+fine*.11,bank);
        }`);
  };
  return (enabled: boolean) => { active.value = +enabled; };
}
