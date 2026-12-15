import * as THREE from 'three';
import type { ClassicRoad } from './classic-road-routes.ts';
import type { VfxQuality } from './vfx-settings.ts';
import { appendAuroraGalleryRidge } from './aurora-gallery-outer-ridge.ts';

export const AURORA_GALLERY_BAYS={from:4060,to:4440,spacing:24} as const;
const {from:FROM,to:TO,spacing:BAY}=AURORA_GALLERY_BAYS;
export const AURORA_GALLERY_NAME='Aurora side avalanche gallery';
const CONCRETE=new THREE.Color('#6d7581'), WET_CONCRETE=new THREE.Color('#444e5a');
const DARK=new THREE.Color('#313a49'), EAVE=new THREE.Color('#4d525e');
const SNOW=new THREE.Color('#d0dbe7'), BLUE_SNOW=new THREE.Color('#9db2c7'), FOOT=new THREE.Color('#6e7f8d');
const AMBER=new THREE.Color('#f5bb68'), SOCKET=new THREE.Color('#495263');
const WARM_BOUNCE=new THREE.Color('#ad865f');

export function createAuroraGalleryGeometry(route:ClassicRoad, outerRidge=false):THREE.BufferGeometry {
  const xyz:number[]=[], rgb:number[]=[], index:number[]=[], bayEnds:number[]=[], concreteMask:number[]=[];
  const paint=new THREE.Color();
  type Cross=readonly [offset:number, height:number];
  type Tint=(s:number,x:number,y:number)=>THREE.Color;
  // Bake damp formwork and salt at the footing into the old vertices. Sampling each
  // endpoint by route distance gives duplicate strip/bay edges identical colors.
  const concrete:Tint=(s,_x,y)=>{
    const stains=.26+.17*Math.sin(s*.237)+.09*Math.cos(s*.113);
    const salt=1-THREE.MathUtils.smoothstep(y,-.5,6);
    return paint.copy(CONCRETE).lerp(WET_CONCRETE,stains).lerp(SNOW,salt*.19);
  };
  // Bake a small amber pool per bay in the existing vertices. The outer lip stays
  // cold, and shared six-metre seams derive from the same station.
  const lampBounce=(s:number)=>{
    const toLamp=Math.abs(((s-FROM)%BAY)-BAY/2);
    return 1-THREE.MathUtils.smoothstep(toLamp,1,11);
  };
  const underEave:Tint=(s,x)=>{
    const recess=THREE.MathUtils.smoothstep(x,15.25,35);
    return paint.copy(EAVE).lerp(DARK,recess).lerp(WARM_BOUNCE,lampBounce(s)*(.06+.26*recess));
  };
  const rearWall:Tint=(s,x,y)=>concrete(s,x,y)
    .lerp(WARM_BOUNCE,lampBounce(s)*.22*THREE.MathUtils.smoothstep(y,2,13.3));
  const snowCap:Tint=(s,x)=>{
    const blue=.27+.16*Math.sin(s*.082+x*.16)+.12*Math.cos(s*.039-x*.23);
    return paint.copy(SNOW).lerp(BLUE_SNOW,blue);
  };
  function point(s:number,x:number,y:number,tint:THREE.Color|Tint){
    const [px,pz]=route.point(s,x), i=xyz.length/3;
    xyz.push(px,(route.elevation?.(s)??0)+y,pz);
    const color=typeof tint==='function'?tint(s,x,y):tint;
    rgb.push(color.r,color.g,color.b);
    concreteMask.push(tint===concrete||tint===rearWall?255:0);
    return i;
  }
  const quad=(a:number,b:number,c:number,d:number)=>index.push(a,b,c,a,c,d);
  const strip=(s:number,t:number,a:Cross,b:Cross,color:THREE.Color|Tint)=>
    quad(point(s,a[0],a[1],color),point(t,a[0],a[1],color),point(t,b[0],b[1],color),point(s,b[0],b[1],color));
  for(let from=FROM;from<TO;from+=BAY){
    const to=Math.min(TO,from+BAY), mid=(from+to)/2;
    for(let start=from;start<to;start+=6){
      const stop=Math.min(to,start+6);
      strip(start,stop,[15.25,11.8],[15.25,13.25],concrete);
      strip(start,stop,[15.25,11.8],[35,13.3],underEave);
      strip(start,stop,[15.25,13.25],[36.25,15.7],concrete);
      strip(start,stop,[35,13.3],[35,-.55],rearWall);
      strip(start,stop,[15.45,13.26],[22.8,14.35],snowCap);
      strip(start,stop,[22.8,14.35],[36.25,15.93],snowCap);
      strip(start,stop,[36.25,15.7],[43.8,21.6],FOOT);
      strip(start,stop,[43.8,21.6],[51.9,24.3],snowCap);
      strip(start,stop,[16.0,-.58],[34.98,-.48],FOOT);
    }
    const front=mid-1.43,back=mid+1.43;
    const column=xyz.length/3;
    for(const [x,y] of [[16.4,-.75],[18.37,-.75],[21.2,12.29],[19.36,12.29]]){
      point(front,x,y,concrete);
      point(back,x,y,concrete);
    }
    for(let i=0;i<4;i++){
      const a=column+i*2,b=column+((i+1)%4)*2;
      quad(a,a+1,b+1,b);
    }
    quad(column,column+2,column+4,column+6);
    quad(column+1,column+7,column+5,column+3);
    // Baked amber fitting under the eave, not a point light or transparent overlay.
    strip(mid-3.5,mid+3.5,[21.3,12.16],[22,12.16],SOCKET);
    strip(mid-3.14,mid+3.14,[21.41,12.105],[21.89,12.105],AMBER);
    bayEnds.push(index.length);
  }
  for(const [s,sign] of [[FROM,-1],[TO,1]] as const){
    quad(point(s,15.25,11.8,concrete),point(s,15.25,13.25,concrete),
      point(s,36.25,15.7,concrete),point(s,35,13.3,concrete));
    // Carry the outside roof snow into the hillside at both mouths.
    // The inner toe never crosses the parapet or reaches a driving lane.
    const ridge=[[36.25,15.7,32,-.45],[43.8,21.6,42,.45],
      [51.9,24.3,52.8,1.2],[64.5,21.2,65,-.24]] as const;
    const n=ridge.length;
    const transition=(i:number,j:number):Cross=>{
      const q=i/4, blend=q*q*(3-2*q);
      const [nearX,nearY,farX,farY]=ridge[j];
      return [THREE.MathUtils.lerp(nearX,farX,blend),THREE.MathUtils.lerp(nearY,farY,blend)];
    };
    for(let i=0;i<=4;i++){
      for(let j=0;j<n;j++){
        const [x,y]=transition(i,j);
        const tint=paint.copy(j===0?FOOT:SNOW).multiplyScalar(.9+.1*Math.cos(i*.8+j*.67));
        const v=point(s+sign*16.5*i,x,y,tint);
        if(i&&j)quad(v-n-1,v-1,v,v-n);
      }
    }
    for(let i=1;i<=4;i++)for(const j of [0,n-1]){
      const [x,y]=transition(i-1,j),[nextX,nextY]=transition(i,j);
      const sa=s+sign*16.5*(i-1),sb=s+sign*16.5*i;
      // Solid, buried shoulders avoid floating snow sheets at oblique camera angles.
      quad(point(sa,x,y,FOOT),point(sb,nextX,nextY,FOOT),point(sb,nextX,-1.15,DARK),point(sa,x,-1.15,DARK));
    }
  }
  const outerRidgeIndexStart=index.length;
  if(outerRidge)appendAuroraGalleryRidge(FROM,TO,point,snowCap,index);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geometry.setAttribute('galleryConcrete',new THREE.Uint8BufferAttribute(concreteMask,1,true));
  geometry.setIndex(index);
  geometry.userData.bayEnds=bayEnds;
  geometry.userData.outerRidgeIndexStart=outerRidgeIndexStart;
  geometry.computeVertexNormals();
  return geometry;
}

export function createAuroraGallery(scene:THREE.Scene) {
  let mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>|undefined;
  let last:ClassicRoad|undefined, disposed=false;
  const material=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.88});
  const formwork={value:0};
  material.customProgramCacheKey=()=> 'aurora-gallery-opaque-v2';
  material.onBeforeCompile=shader=>{
    shader.uniforms.auroraGalleryFormwork=formwork;
    const varying='varying vec3 vGalleryWorld;\nvarying float vGalleryConcrete;';
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>\nattribute float galleryConcrete;\n${varying}`)
      // Gallery geometry is built at absolute route coordinates, before mesh rebasing.
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvGalleryWorld=position;\nvGalleryConcrete=galleryConcrete;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>\n${varying}\nuniform float auroraGalleryFormwork;`)
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        if (auroraGalleryFormwork > 0.5) {
          vec3 galleryP = vGalleryWorld;
          float course = galleryP.y * 0.76;
          float distanceAlong = -galleryP.z + 0.36 * galleryP.x;
          float coursePixel = max(0.006, fwidth(course));
          float alongPixel = max(0.008, fwidth(distanceAlong));
          float nearForm = (1.0 - smoothstep(90.0, 220.0, length(vViewPosition)))
            * (1.0 - smoothstep(0.26, 0.75, coursePixel));
          if (vGalleryConcrete > 0.5 && nearForm > 0.001) {
            float courseEdge = abs(fract(course) - 0.5);
            float formJoint = 1.0 - smoothstep(0.016, 0.045 + coursePixel, courseEdge);
            float jointPhase = distanceAlong * 0.145 + 0.5 * mod(floor(course + 0.5), 2.0);
            float panelJoint = 1.0 - smoothstep(0.012, 0.045 + alongPixel * 0.145, abs(fract(jointPhase) - 0.5));
            float mottled = sin(distanceAlong * 0.25 + sin(course * 0.41))
              * sin(distanceAlong * 0.77 - course * 0.27);
            float damp = smoothstep(0.18, 0.86, mottled) * (0.5 + 0.5 * sin(course * 0.28 + distanceAlong * 0.08));
            diffuseColor.rgb *= 1.0 - nearForm * (0.24 * formJoint + 0.16 * panelJoint + 0.19 * damp);
          }
        }
      `)
      .replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
      float galleryAmber = smoothstep(0.73,0.92,vColor.r) * (1.0-smoothstep(0.42,0.55,vColor.b));
      totalEmissiveRadiance += galleryAmber * vec3(0.47,0.24,0.085);
      #endif
    `);
  };
  return {
    update(route:ClassicRoad,distance:number,surfaceQuality:VfxQuality='low'):void {
      if(disposed)return;
      formwork.value=surfaceQuality==='low'?0:1;
      if(!route.elevation||distance<FROM-680||distance>TO+260){if(mesh)mesh.visible=false;return;}
      if(!mesh || route!==last){
        if(mesh){mesh.removeFromParent();mesh.geometry.dispose();}
        mesh=new THREE.Mesh(createAuroraGalleryGeometry(route,true),material);
        mesh.name=AURORA_GALLERY_NAME;
        last=route;
        scene.add(mesh);
      }
      const geometry=mesh.geometry;
      const count=surfaceQuality==='low'?geometry.userData.outerRidgeIndexStart:geometry.index!.count;
      if(geometry.drawRange.count!==count)geometry.setDrawRange(0,count);
      const [x,z]=route.point(distance);
      mesh.position.set(-x,-route.elevation(distance),-z);
      mesh.visible=true;
    },
    hide():void{if(mesh)mesh.visible=false;},
    dispose():void{
      if(disposed)return;
      disposed=true;
      if(mesh){mesh.geometry.dispose();mesh.removeFromParent();mesh=undefined;}
      material.dispose();
    },
  };
}
