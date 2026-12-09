import * as THREE from 'three';
import type { ClassicRoad } from './classic-road-routes.ts';

const FROM=4060, TO=4440, BAY=24;
export const AURORA_GALLERY_NAME='Aurora side avalanche gallery';
const CONCRETE=new THREE.Color('#7e8791'), DARK=new THREE.Color('#49566a');
const SNOW=new THREE.Color('#b6c9d8'), FOOT=new THREE.Color('#6e7f8d');
const AMBER=new THREE.Color('#ffe398'), SOCKET=new THREE.Color('#495263');

export function createAuroraGalleryGeometry(route:ClassicRoad):THREE.BufferGeometry {
  const xyz:number[]=[], rgb:number[]=[], index:number[]=[], bayEnds:number[]=[];
  const paint=new THREE.Color();
  type Cross=readonly [offset:number, height:number];
  function point(s:number,x:number,y:number,color:THREE.Color){
    const [px,pz]=route.point(s,x), i=xyz.length/3;
    xyz.push(px,(route.elevation?.(s)??0)+y,pz);
    rgb.push(color.r,color.g,color.b);
    return i;
  }
  const quad=(a:number,b:number,c:number,d:number)=>index.push(a,b,c,a,c,d);
  const strip=(s:number,t:number,a:Cross,b:Cross,color:THREE.Color)=>
    quad(point(s,a[0],a[1],color),point(t,a[0],a[1],color),point(t,b[0],b[1],color),point(s,b[0],b[1],color));
  for(let from=FROM;from<TO;from+=BAY){
    const to=Math.min(TO,from+BAY), mid=(from+to)/2;
    for(let start=from;start<to;start+=6){
      const stop=Math.min(to,start+6), shade=.93+.07*Math.sin(start*.13);
      strip(start,stop,[15.25,11.8],[15.25,13.25],paint.copy(CONCRETE).multiplyScalar(shade));
      strip(start,stop,[15.25,11.8],[35,13.3],DARK);
      strip(start,stop,[15.25,13.25],[36.25,15.7],CONCRETE);
      strip(start,stop,[35,13.3],[35,-.55],paint.copy(CONCRETE).multiplyScalar(shade));
      strip(start,stop,[15.45,13.26],[22.8,14.35],SNOW);
      strip(start,stop,[22.8,14.35],[36.25,15.93],SNOW);
      strip(start,stop,[36.25,15.7],[43.8,21.6],FOOT);
      strip(start,stop,[43.8,21.6],[51.9,24.3],SNOW);
      strip(start,stop,[16.0,-.58],[34.98,-.48],FOOT);
    }
    const front=mid-1.43,back=mid+1.43;
    const column=xyz.length/3;
    for(const [x,y] of [[16.4,-.75],[18.37,-.75],[21.2,12.29],[19.36,12.29]]){
      point(front,x,y,CONCRETE);
      point(back,x,y,CONCRETE);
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
    quad(point(s,15.25,11.8,CONCRETE),point(s,15.25,13.25,CONCRETE),
      point(s,36.25,15.7,CONCRETE),point(s,35,13.3,CONCRETE));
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
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geometry.setIndex(index);
  geometry.userData.bayEnds=bayEnds;
  geometry.computeVertexNormals();
  return geometry;
}

export function createAuroraGallery(scene:THREE.Scene) {
  let mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>|undefined;
  let last:ClassicRoad|undefined, disposed=false;
  const material=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.88});
  material.customProgramCacheKey=()=> 'aurora-gallery-opaque-v1';
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
      float galleryAmber = smoothstep(0.73,0.92,vColor.r) * (1.0-smoothstep(0.42,0.55,vColor.b));
      totalEmissiveRadiance += galleryAmber * vec3(0.47,0.24,0.085);
      #endif
    `);
  };
  return {
    update(route:ClassicRoad,distance:number):void {
      if(disposed)return;
      if(!route.elevation||distance<FROM-680||distance>TO+260){if(mesh)mesh.visible=false;return;}
      if(!mesh || route!==last){
        if(mesh){mesh.removeFromParent();mesh.geometry.dispose();}
        mesh=new THREE.Mesh(createAuroraGalleryGeometry(route),material);
        mesh.name=AURORA_GALLERY_NAME;
        last=route;
        scene.add(mesh);
      }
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
