import { MeshStandardMaterial } from 'three';

/** Preserve native wall/roof/lamp geometry and reuse the segment's existing draw and maps. */
export function createNeonUnderpassWash(stock: MeshStandardMaterial) {
  const material = stock.clone(), finite = { value: 0 };
  material.customProgramCacheKey = () => 'neon-underpass-panel-wash-v1';
  material.onBeforeCompile = shader => {
    shader.uniforms.neonUnderpassFinite = finite;
    shader.vertexShader = 'varying vec4 neonUnderpassFace;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nneonUnderpassFace = vec4(position, normal.x);');
    shader.fragmentShader = 'uniform float neonUnderpassFinite; varying vec4 neonUnderpassFace;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      // Quantized GLB normalized coordinates: only the inner four tile-panel triangles
      // at abs(x)=.950. Its casing, the existing lamp lip and roof have different planes.
      vec3 upPanel = neonUnderpassFace.xyz;
      if(neonUnderpassFinite > .5 && abs(abs(upPanel.x)-.950)<.0014 && upPanel.x*neonUnderpassFace.w<-.80){
        float rib = 1.0-smoothstep(.017,.111,abs(upPanel.z + .303));
        float belowLamp = smoothstep(-.220,-.125,upPanel.y) * (1.0-smoothstep(.056,.089,upPanel.y));
        totalEmissiveRadiance += vec3(.19,.082,.024) * rib * belowLamp;
      }`);
  };
  return { material, finite };
}
