import type { MeshStandardMaterial } from 'three';

/** Keep the existing warning footprint and passed-marker cull. The high-tier
 * steel shaft and its two orange collars share the original opaque draw. */
export function addVolcanicPylonLook(material:MeshStandardMaterial,height:number) {
  const station={value:0}, paint={value:1};
  material.customProgramCacheKey=()=> 'volcanic-pylon-collars-v2';
  material.onBeforeCompile=shader=>{
    shader.uniforms.atlasVolcanicPylonPlayer=station;
    shader.uniforms.atlasVolcanicPylonPaint=paint;
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float volcanicPylonStation; uniform float atlasVolcanicPylonPlayer; varying float vAtlasPylonHeight;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vAtlasPylonHeight = position.y / ${height.toFixed(2)} + .5;
        float passed = atlasVolcanicPylonPlayer - volcanicPylonStation;
        if (passed > 0. && passed < 18.) transformed = vec3(0.);
      `);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vAtlasPylonHeight; uniform float atlasVolcanicPylonPaint;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float atlasPylonCollar = 1.;
        if (atlasVolcanicPylonPaint > .5) {
          float pylonAA = clamp(fwidth(vAtlasPylonHeight), .006, .045);
          float head = 1. - smoothstep(.067, .067 + pylonAA, abs(vAtlasPylonHeight - .88));
          float base = 1. - smoothstep(.037, .037 + pylonAA, abs(vAtlasPylonHeight - .22));
          atlasPylonCollar = max(head, base);
          vec3 steel = mix(vec3(.054,.048,.046), vec3(.098,.074,.057), clamp(vAtlasPylonHeight,0.,1.));
          diffuseColor.rgb = mix(steel, diffuseColor.rgb, atlasPylonCollar);
        }
      `)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (atlasVolcanicPylonPaint > .5) totalEmissiveRadiance *= .06 + .94 * atlasPylonCollar;
      `);
  };
  return (distance:number, detailed:boolean)=>{
    station.value=distance;
    paint.value=detailed?1:0;
  };
}
