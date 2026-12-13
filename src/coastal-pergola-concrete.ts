import type { MeshStandardMaterial } from 'three';

/** Cast coastal concrete with 4 m formwork bays drawn on a 24 m wall box.
 * Limit the finish to side faces and soften joints with distance. */
export function addCoastalPergolaConcrete(material: MeshStandardMaterial): void {
  const varying='varying vec2 coastalPergolaUv; varying float coastalPergolaSide;';
  material.customProgramCacheKey=()=> 'coastal-pergola-concrete-v1';
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\n'+varying)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        coastalPergolaUv = uv;
        coastalPergolaSide = abs(normal.x);
      `);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\n'+varying)
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 wallUv = coastalPergolaUv;
        float panel = 6.0 * wallUv.x;
        float panelAA = fwidth(panel);
        float seam = 1.0 - smoothstep(.013, .042 + min(panelAA,.16), abs(fract(panel+.5)-.5));
        seam *= 1.0 - smoothstep(.13,.43,panelAA);
        float aggregate = sin(panel*31.41592654+wallUv.y*55.0)
                        * cos(panel*50.26548246-wallUv.y*41.0);
        float grain = 1.0 - smoothstep(.15,.38,8.0*panelAA);
        float saltPhase = sin(panel*12.56637061+1.4*sin(wallUv.y*9.0));
        float saltTrace = smoothstep(.52,.97,saltPhase)*smoothstep(.25,.9,wallUv.y);
        float tide = 1.0 - smoothstep(.035,.35,wallUv.y+.042*sin(panel*6.28318531));
        vec3 concrete = mix(vec3(1.23,1.11,.96), vec3(.72,.75,.72), tide);
        concrete *= 1.0-.26*seam+.075*aggregate*grain+.10*saltTrace;
        diffuseColor.rgb *= mix(vec3(1.0),concrete,coastalPergolaSide);
      `);
  };
}
