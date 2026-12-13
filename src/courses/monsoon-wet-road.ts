import type { MeshStandardMaterial } from 'three';

type Hooks = Pick<MeshStandardMaterial, 'onBeforeCompile' | 'customProgramCacheKey'>;
const originals = new WeakMap<MeshStandardMaterial,Hooks>();

/** Opaque wet surface, with rain sheen and shoulder paint in the same material. */
export function setMonsoonRoadFilm(material:MeshStandardMaterial, active:boolean) {
  const before=originals.get(material);
  if(!active){
    if(!before)return;
    material.onBeforeCompile=before.onBeforeCompile;
    material.customProgramCacheKey=before.customProgramCacheKey;
    material.needsUpdate=true;
    originals.delete(material);
    return;
  }
  if(before)return;
  const original={onBeforeCompile:material.onBeforeCompile,customProgramCacheKey:material.customProgramCacheKey};
  originals.set(material,original);
  const key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'|monsoon-wet-road-v6';
  material.onBeforeCompile=function(shader,renderer){
    original.onBeforeCompile.call(this,shader,renderer);
    shader.vertexShader='varying vec2 vMonsoonRoadUV;\n'+shader.vertexShader
      .replace('#include <uv_vertex>','#include <uv_vertex>\nvMonsoonRoadUV = uv;');
    shader.fragmentShader='varying vec2 vMonsoonRoadUV;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float monsoonEdge = smoothstep(.12,.50,abs(vMonsoonRoadUV.x-.5));
        float monsoonSpread = .50 + .25 * sin(vMonsoonRoadUV.y*.094 + vMonsoonRoadUV.x*17.)
          + .16 * sin(vMonsoonRoadUV.y*.167 - vMonsoonRoadUV.x*29.);
        float monsoonWetFilm = smoothstep(.26,.76,monsoonSpread+.12*monsoonEdge);
        // Keep the absorptive wet ground under narrower, irregular runoff bands.
        float monsoonRunnels = smoothstep(.51,.79,monsoonSpread+.18*monsoonEdge);
        // Subtle broken aggregate suppresses large mirror-like highlights without a texture.
        float monsoonGrainFootprint = max(fwidth(vMonsoonRoadUV.y)*2.7, fwidth(vMonsoonRoadUV.x)*54.);
        float monsoonAsphaltGrain = .50 + .28*sin(vMonsoonRoadUV.y*.94+vMonsoonRoadUV.x*49.)
          + .17*cos(vMonsoonRoadUV.y*2.7-vMonsoonRoadUV.x*113.);
        monsoonAsphaltGrain = mix(monsoonAsphaltGrain,.50,smoothstep(.35,1.4,monsoonGrainFootprint));
        diffuseColor.rgb *= 1.0 - .13 * monsoonWetFilm - .155 * monsoonRunnels
          + .055 * (monsoonAsphaltGrain-.5) * monsoonWetFilm;
        // The flooded reference reads as cool slate, not the old ochre mud.
        // Retain the broken runoff values and leave the edge-paint mix below.
        float monsoonMineralBase = dot(diffuseColor.rgb, vec3(.2126,.7152,.0722));
        vec3 monsoonSlateAggregate = monsoonMineralBase * mix(vec3(.89,.96,1.04),vec3(.76,.89,1.04),monsoonWetFilm);
        diffuseColor.rgb = mix(diffuseColor.rgb,monsoonSlateAggregate,.74);
        // 18 cm of faded paint, offset 70 cm from each 27 m road edge.
        float monsoonRoadEdge = min(vMonsoonRoadUV.x, 1.0-vMonsoonRoadUV.x);
        float monsoonEdgeAA = max(fwidth(monsoonRoadEdge),.00035);
        float monsoonEdgePaint = clamp((.0034+.5*monsoonEdgeAA-abs(monsoonRoadEdge-.026))/
          monsoonEdgeAA,0.0,1.0)*min(1.0,.0068/monsoonEdgeAA);
        float monsoonPaintWear = .51 + .14*sin(vMonsoonRoadUV.y*.61) + .09*sin(vMonsoonRoadUV.y*1.47);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.48,.52,.47),monsoonEdgePaint*monsoonPaintWear);
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor,.39 + .18 * monsoonAsphaltGrain,monsoonWetFilm*.35 + monsoonRunnels*.20);
      `)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float monsoonGrazing = 1.0 - clamp(dot(normal, normalize(vViewPosition)),0.0,1.0);
        totalEmissiveRadiance += vec3(.052,.076,.080) * monsoonWetFilm * (.28 + .72 * monsoonRunnels) * monsoonGrazing * monsoonGrazing;
      `);
  };
  material.needsUpdate=true;
}
