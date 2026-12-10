import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ClassicRoad } from './classic-road-routes.ts';
import { CLASSIC_CURB } from './classic-road-render.ts';

const STATIONS=[2000,2040,2080,2530,2574,2618,3210,3254,3298];
export const AURORA_CHEVRON_NAME='Aurora outer-curve chevrons';

export function auroraChevronPlacements(route:ClassicRoad) {
  if(!route.elevation) return [];
  return STATIONS.flatMap(metres=>{
    const heading=route.heading(metres), bend=Math.sin(route.heading(metres+65)-heading);
    if(Math.abs(bend)<.035) return [];
    const turn=Math.sign(bend),[x,z]=route.point(metres,-turn*(CLASSIC_CURB.lateral+3.8));
    return [{x,y:route.elevation!(metres),z,metres,turn,yaw:-heading}];
  });
}

function tint(geometry:THREE.BufferGeometry,hex:string):THREE.BufferGeometry {
  const color=new THREE.Color(hex),count=geometry.getAttribute('position').count;
  const rgb=new Float32Array(count*3);
  for(let i=0;i<count;i++) rgb.set(color.toArray(),i*3);
  geometry.setAttribute('color',new THREE.BufferAttribute(rgb,3));
  geometry.deleteAttribute('uv');
  return geometry;
}

export function createAuroraChevronGeometry(turn:number):THREE.BufferGeometry {
  const panelY=1.80;
  const box=(w:number,h:number,d:number,x:number,y:number,color:string)=>
    tint(new THREE.BoxGeometry(w,h,d).translate(x,y,0),color);
  const parts=[box(2.42,.82,.145,0,panelY,'#272923'),
    box(.14,1.64,.16,-.86,.73,'#626970'),box(.14,1.64,.16,.86,.73,'#626970')];
  const xy=[[-.31,-.31],[-.10,-.31],[.27,0],[-.10,.31],[-.31,.31],[.09,0]];
  const xyz:number[]=[], indices:number[]=[];
  for(const centre of [-.72,0,.72]){
    const n=xyz.length/3;
    for(const [x,y] of xy) xyz.push(x*turn+centre,y+panelY,.074);
    const faces=turn>0?[0,1,5,1,2,5,2,3,5,3,4,5]:[0,5,1,1,5,2,2,5,3,3,5,4];
    for(const i of faces) indices.push(n+i);
  }
  const glyphs=new THREE.BufferGeometry();
  glyphs.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  glyphs.setIndex(indices);
  glyphs.computeVertexNormals();
  parts.push(tint(glyphs,'#ffc16a'));
  const merged=mergeGeometries(parts)!;
  for(const part of parts) part.dispose();
  return merged;
}

export function createAuroraChevrons(scene:THREE.Scene) {
  let routeInUse:ClassicRoad|undefined;
  let mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>|undefined;
  const hide=()=>{if(mesh)mesh.visible=false;};
  const dispose=()=>{
    if(mesh){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();mesh=undefined;}
    routeInUse=undefined;
  };
  return {
    update(route:ClassicRoad,distance:number) {
      if(!route.elevation||distance<1720||distance>3475){hide();return;}
      if(route!==routeInUse){
        dispose();
        const parts=auroraChevronPlacements(route).map(s=>createAuroraChevronGeometry(s.turn).rotateY(s.yaw).translate(s.x,s.y,s.z));
        if(!parts.length) return;
        const geometry=mergeGeometries(parts)!;
        for(const piece of parts) piece.dispose();
        const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82});
        material.customProgramCacheKey=()=>'aurora-chevron-amber-v1';
        material.onBeforeCompile=s=>{
          s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`
            #include <emissivemap_fragment>
            #ifdef USE_COLOR
            totalEmissiveRadiance += smoothstep(.70,.95,vColor.r) * vec3(.25,.12,.025);
            #endif
          `);
        };
        mesh=new THREE.Mesh(geometry,material);
        mesh.name=AURORA_CHEVRON_NAME;
        scene.add(mesh);
        routeInUse=route;
      }
      if(mesh){
        const [x,z]=route.point(distance);
        mesh.position.set(-x,-route.elevation(distance),-z);
        mesh.visible=true;
      }
    },hide,dispose,
  };
}
