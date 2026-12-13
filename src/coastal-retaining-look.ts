import { Float32BufferAttribute, Mesh, type Object3D, MeshStandardMaterial, type Material } from 'three';
import { coastalInlandWallRun, coastalInlandWallTaper } from './coastal-retaining-wall.ts';

const KEY='coastal-retaining-concrete-v3';
const HEIGHT=[0,.045,.94,1], FACE=[0,1,1,0];

/** Label only existing concrete vertices within the paired bank, in real station metres. */
export function dressCoastalRetainingFace(bank:Mesh, materials:Map<string,Material>, from:number, to:number, rows:number):boolean {
  const run=coastalInlandWallRun(from,to);
  if(!run||!(bank.material instanceof MeshStandardMaterial))return false;
  const g=bank.geometry, count=g.getAttribute('position').count;
  const slices=(rows-1)*2, start=rows*4;
  if(count<(rows*2+slices+1+rows-1)*4)return false;
  const sites=new Float32Array(count*3);
  const metres=(line:number)=>from+(to-from)*line/slices;
  const set=(i:number,s:number,y:number,fade:number)=>{sites[i*3]=s;sites[i*3+1]=y;sites[i*3+2]=fade*coastalInlandWallTaper(s,run);};
  let cursor=start;
  for(let line=0;line<=slices;line++){
    for(let ring=0;ring<4;ring++)set(cursor++,metres(line),HEIGHT[ring]!,FACE[ring]!);
  }
  for(let line=1;line<slices;line+=2){
    for(const ring of [1,2])for(const dir of [-1,1])
      set(cursor++,metres(line+dir*.026),HEIGHT[ring]!,1);
  }
  g.setAttribute('coastalWallSite',new Float32BufferAttribute(sites,3));
  bank.material=coastalRetainingMaterial(bank.material,materials);
  return true;
}

/** Warm the retaining program in a bank mesh already in the hidden rack. */
export function warmCoastalRetainingFace(earth:Object3D, source:MeshStandardMaterial, materials:Map<string,Material>):void {
  const [bank]=earth.children;
  if(!(bank instanceof Mesh))return;
  const count=bank.geometry.getAttribute('position').count;
  bank.geometry.setAttribute('coastalWallSite',new Float32BufferAttribute(new Float32Array(count*3),3));
  bank.material=coastalRetainingMaterial(source,materials);
}

function coastalRetainingMaterial(source:MeshStandardMaterial,materials:Map<string,Material>):MeshStandardMaterial {
  let concrete=materials.get(KEY);
  if(!(concrete instanceof MeshStandardMaterial)){
    concrete=source.clone();
    concrete.customProgramCacheKey=()=>KEY;
    concrete.onBeforeCompile=shader=>{
      const varying='varying vec3 vCoastalWallSite;';
      shader.vertexShader=shader.vertexShader
        .replace('#include <common>','#include <common>\nattribute vec3 coastalWallSite; '+varying)
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvCoastalWallSite = coastalWallSite;');
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <common>','#include <common>\n'+varying)
        .replace('#include <color_fragment>',`#include <color_fragment>
          float wallPanel=vCoastalWallSite.x*.25;
          float wallAA=fwidth(wallPanel);
          float face=smoothstep(.09,.88,vCoastalWallSite.z);
          float tide=0.;
          if(face>0.){
            float y=vCoastalWallSite.y;
            float joint=1.-smoothstep(.012,.035+min(wallAA,.13),abs(fract(wallPanel+.5)-.5));
            joint*=1.-smoothstep(.14,.42,wallAA);
            float grain=1.-smoothstep(.19,.53,wallAA*8.);
            float grit=.58*sin(wallPanel*29.7+y*39.6+2.7*sin(wallPanel*5.3-y*14.))
              +.42*sin(wallPanel*47.2-y*37.8+1.9*sin(wallPanel*9.2+y*7.));
            float saltStreak=smoothstep(.52,.97,sin(wallPanel*12.4+1.1*sin(y*8.9)));
            saltStreak*=smoothstep(.23,.86,y);
            tide=1.-smoothstep(.06,.42,y+.063*sin(wallPanel*6.28318));
            float castNeutral=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
            vec3 castBase=mix(diffuseColor.rgb,castNeutral*vec3(1.075,1.,.901),.72);
            vec3 concreteHue=mix(vec3(1.16,1.09,1.025),vec3(.60,.68,.69),tide);
            vec3 castFinish=castBase*concreteHue*(1.-.36*joint+.037*grain*grit+.14*saltStreak);
            diffuseColor.rgb=mix(diffuseColor.rgb,castFinish,face);
          }
        `)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,.65,tide*face*.71);
        `);
    };
    materials.set(KEY,concrete);
  }
  return concrete as MeshStandardMaterial;
}
