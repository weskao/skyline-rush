import { Mesh, MeshStandardMaterial, type Group, type Material } from 'three';

const HULL='#475575', VIEWPORT='#7d9db1';

function cladHull(material:MeshStandardMaterial):void{
  material.roughness=.61;
  material.metalness=.23;
  material.customProgramCacheKey=()=> 'cosmic-armored-habitat-v1';
  material.onBeforeCompile=shader=>{
    const vary='varying vec2 cosmicHullPanel;';
    shader.vertexShader=vary+'\n'+shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\ncosmicHullPanel=uv;');
    shader.fragmentShader=vary+'\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 panel=cosmicHullPanel*vec2(5.,3.);
      panel.x+=.46*mod(floor(panel.y),2.);
      vec2 f=fract(panel), edge=min(f,1.-f);
      vec2 antialias=max(fwidth(panel),vec2(.006));
      vec2 join=1.-smoothstep(vec2(.016),vec2(.048)+antialias*.56,edge);
      float seam=max(join.x,join.y)*(1.-smoothstep(.31,.92,max(antialias.x,antialias.y)));
      float tint=mod(floor(panel.x)*7.+floor(panel.y)*3.,11.)/10.;
      float lip=smoothstep(.025,.095,min(edge.x,edge.y))-smoothstep(.095,.156,min(edge.x,edge.y));
      diffuseColor.rgb*=.89+.20*tint+.11*lip-.58*seam;
      diffuseColor.rgb+=vec3(.021,.023,.030)*lip*(1.-seam);
    `);
  };
}

/** Reuse the exact opacities, geometry and transforms; only the existing hull and panes change. */
export function styleCosmicHabitat(group:Group, cache:Map<string,Material>):void{
  for(const child of group.children){
    if(!(child instanceof Mesh)||!(child.material instanceof MeshStandardMaterial))continue;
    const color='#'+child.material.color.getHexString();
    if(color!==HULL&&color!==VIEWPORT)continue;
    const key='cosmic-habitat-'+color;
    let appearance=cache.get(key);
    if(!appearance){
      const material=child.material.clone();
      if(color===HULL)cladHull(material);
      else{
        material.color.set('#8a694e');
        material.emissive.set('#ffbc79');
        material.emissiveIntensity=.26;
      }
      cache.set(key,appearance=material);
    }
    child.material=appearance;
  }
}
