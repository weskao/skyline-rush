import { ExtrudeGeometry, Shape, type MeshStandardMaterial } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// Reuse one thin sandstone arch for the ground-floor arcade and deep portico.
export const officeArch = (() => {
  const outline = new Shape();
  for (const [radius, back] of [[1,false],[.73,true]] as const) {
    for (let i=0;i<=8;i++) {
      const a = (back ? 8-i : i)*Math.PI/8;
      const x = radius*Math.cos(a), y = radius*Math.sin(a);
      if (i===0&&!back) outline.moveTo(x,y); else outline.lineTo(x,y);
    }
  }
  outline.closePath();
  const geometry = new ExtrudeGeometry(outline,{depth:1,bevelEnabled:false}).translate(0,0,-.5);
  // Match the existing indexed limestone primitives so this trims into their batch.
  geometry.clearGroups();
  const indexed = mergeVertices(geometry);
  geometry.dispose();
  return indexed;
})();

/** A static warm bounce on the eight existing street-facing arcade recesses. */
export function shadeTaipeiOfficeArcade(material:MeshStandardMaterial) {
  const strength={value:0};
  const compile=material.onBeforeCompile, key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'|taipei-office-arcade-v1';
  material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    shader.uniforms.taipeiOfficeArcade=strength;
    shader.vertexShader='varying vec3 vTaipeiOfficeArcade;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        float wing = abs(position.x);
        // Authored panel fronts: box center z=3.47, depth=.22, y=2.96, height=4.15.
        // Test once per vertex; the nearby central door and the roof flag are elsewhere.
        bool recess = normal.z > .999 && abs(position.z - 3.58) < .005
          && wing >= 13.49 && wing <= 46.51 && position.y >= .884 && position.y <= 5.036;
        vTaipeiOfficeArcade = recess
          ? vec3((mod(wing,10.)-5.)/1.5, (position.y-3.2)/2.22, 1.) : vec3(0.);
      `);
    shader.fragmentShader='varying vec3 vTaipeiOfficeArcade;\nuniform float taipeiOfficeArcade;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        if (taipeiOfficeArcade > 0. && vTaipeiOfficeArcade.z > .999) {
          float wash = 1. - smoothstep(.18, 1., length(vTaipeiOfficeArcade.xy));
          totalEmissiveRadiance += taipeiOfficeArcade * wash * vec3(.205,.076,.018);
        }
      `);
  };
  return strength;
}
