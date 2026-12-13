import type { MeshStandardMaterial } from 'three';

type Stock = Pick<MeshStandardMaterial, 'onBeforeCompile' | 'customProgramCacheKey'>;
const detailed = new WeakMap<MeshStandardMaterial,Stock>();

/** Fixed needles and under-bough snow shade on the same opaque tree batches. */
export function setAuroraFirGrain(material:MeshStandardMaterial,enabled:boolean,snow:boolean) {
  const previous=detailed.get(material);
  if (!enabled) {
    if (!previous) return;
    material.onBeforeCompile=previous.onBeforeCompile;
    material.customProgramCacheKey=previous.customProgramCacheKey;
    material.needsUpdate=true;
    detailed.delete(material);
    return;
  }
  if (previous) return;
  const stock={onBeforeCompile:material.onBeforeCompile,customProgramCacheKey:material.customProgramCacheKey};
  detailed.set(material,stock);
  const key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+(snow ? '|atlas-fir-grain-snow' : '|atlas-fir-grain-needle');
  const vary='varying vec3 atlasFirLocal;\nvarying float atlasFirSeed;\n';
  material.onBeforeCompile=function (shader,renderer){
    stock.onBeforeCompile.call(this,shader,renderer);
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      atlasFirLocal = position;
      atlasFirSeed=0.0;
      #ifdef USE_INSTANCING
        atlasFirSeed=dot(instanceMatrix[3].xz,vec2(.017,.013));
      #endif`);
    const finish=snow?`
      vec3 atlasFirGlacierSnow = mix(vec3(.56,.68,.81),vec3(1.03,1.06,1.09),atlasFirTwigDensity);
      diffuseColor.rgb *= atlasFirGlacierSnow;
    `:`
      vec3 atlasFirNeedleDark = mix(vec3(.53,.62,.64),vec3(1.28,1.18,1.04),atlasFirTwigDensity);
      diffuseColor.rgb *= atlasFirNeedleDark;
    `;
    shader.fragmentShader=vary+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float atlasFirAzimuth = length(atlasFirLocal.xz)>.0001 ? atan(atlasFirLocal.z,atlasFirLocal.x) : 0.0;
      float atlasFirBough = atlasFirLocal.y*26.5 + .91*sin(atlasFirAzimuth*3.0+atlasFirSeed);
      float atlasFirSprigs = atlasFirLocal.y*71.0 + atlasFirAzimuth*9.0 + .5*sin(atlasFirAzimuth*4.0-atlasFirSeed);
      float atlasFirDetail = 1.0-smoothstep(.48,1.95,fwidth(atlasFirSprigs));
      float atlasFirGrain = .48 + .32*sin(atlasFirBough) + .14*sin(atlasFirSprigs)*atlasFirDetail;
      float atlasFirTwigDensity = smoothstep(.11,.84,atlasFirGrain);
      ${finish}`);
  };
  material.needsUpdate=true;
}
