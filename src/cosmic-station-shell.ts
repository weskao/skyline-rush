import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { trackFrame } from './track-paths.ts';

const RANGES = [[260,840],[1380,2070],[2470,3320]] as const;
// The reference shows the second station against the debris-weave bend.
// Keep the earlier planet-view gap and the legacy Low/Endless frontage.
const DETAILED_RANGES = [RANGES[0],[1140,2070],RANGES[2]] as const;
const OFFSET = -24.5;
// Group adjacent repeat panels into short service buildings with distinct
// roof heights, without adding a mesh or changing the shell's road offset.
const FRONTAGE_ROOFS = [
  1.05,1.17,.89,1.10,1.01, // approach: retain its established beats
  .95,1.12,1.22,1.08,.91,1.17,1.04,.93,1.15,1.03,.96,1.04, // near the debris-weave then return to open deck
] as const;
function frontageRoof(station:number) {
  return FRONTAGE_ROOFS[Math.floor((station-1140)/57)] ?? 1;
}
let shared: THREE.BufferGeometry | undefined;

const stationMaterials=new WeakMap<THREE.MeshStandardMaterial,THREE.MeshStandardMaterial>();

function withRecessedLamps(base:THREE.MeshStandardMaterial) {
  const cached=stationMaterials.get(base);
  if(cached)return cached;
  const facade=base.clone();
  facade.vertexColors=true;
  facade.emissive.set('#7d64ad');
  facade.emissiveIntensity=.14;
  facade.customProgramCacheKey=()=>'cosmic-station-facade-v2';
  facade.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 vOrbitalStationLocal;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvOrbitalStationLocal = position;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec3 vOrbitalStationLocal;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
        float warmLens = smoothstep(.34,.45,vColor.r-vColor.b) * smoothstep(.31,.50,vColor.g);
        float stationSide = smoothstep(.65,1.15,vOrbitalStationLocal.x);
        float stationRib = 1. - smoothstep(.027,.065,abs(abs(vOrbitalStationLocal.z)-.38));
        float stationSeam = 1. - smoothstep(.035,.15,abs(vOrbitalStationLocal.y-12.4));
        float stationPanel = mix(.87,1.08,smoothstep(.12,.39,abs(vOrbitalStationLocal.z)));
        diffuseColor.rgb *= mix(1.,stationPanel*(1.- .27*max(stationRib,stationSeam)),stationSide*(1.-warmLens));
        // The broad upper plating is broken into shaded service bays. This is
        // stationary surface detail on the existing shell, not another lamp.
        float stationBayCoordinate = vOrbitalStationLocal.z*2. + .5;
        float stationBayAA = fwidth(stationBayCoordinate);
        float bayDistance = abs(fract(stationBayCoordinate)-.5);
        float bayOpening = 1.-smoothstep(.29,.37+stationBayAA,bayDistance);
        float bayFrame = (1.-smoothstep(.36,.455+stationBayAA,bayDistance))-bayOpening;
        float bayHeight = smoothstep(12.65,13.24,vOrbitalStationLocal.y)
          *(1.-smoothstep(15.60,16.03,vOrbitalStationLocal.y));
        float bayRoof = smoothstep(15.58,15.88,vOrbitalStationLocal.y)
          *(1.-smoothstep(16.02,16.35,vOrbitalStationLocal.y));
        float stationServiceBay = stationSide * (1. - warmLens)
          * (1.-smoothstep(.065,.23,stationBayAA));
        float insetShade = bayOpening*bayHeight*stationServiceBay;
        diffuseColor.rgb *= 1.-insetShade*vec3(.55,.50,.38);
        diffuseColor.rgb += vec3(.022,.026,.045)*stationServiceBay
          *max(0.,bayHeight*bayFrame+.8*bayRoof*bayOpening);

        #endif`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
        float stationLensEdge = smoothstep(.20,.255,abs(vOrbitalStationLocal.z));
        totalEmissiveRadiance += warmLens * mix(.46,.22,stationLensEdge)*vec3(1.,.48,.20);
        #endif`);
  };
  stationMaterials.set(base,facade);
  const release=()=>{
    base.removeEventListener('dispose',release);
    stationMaterials.delete(base);
    facade.dispose();
  };
  base.addEventListener('dispose',release);
  return facade;
}


function shellGeometry() {
  if(shared)return shared;
  const pieces: THREE.BoxGeometry[]=[];
  const add=(x:number,y:number,width:number,height:number,span:number,tint:string,z=0,angle=0)=>{
    const part=new THREE.BoxGeometry(width,height,span).rotateZ(angle).translate(x,y,z);
    const color=new THREE.Color(tint), count=part.attributes.position.count;
    const rgb=new Float32Array(count*3);
    for(let i=0;i<count;i++)color.toArray(rgb,i*3);
    part.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    pieces.push(part);
  };
  add(-.9,.55,11.4,2.5,1,'#4e5368');
  add(-2.3,8.2,8.3,16.4,1,'#404557');
  add(1.5,14.3,5.4,8,.94,'#75788d');
  add(2.42,10.4,4.7,.65,.94,'#9997ab',0,-.27);
  add(3.85,6.45,.6,4.1,.65,'#2c3147');
  add(4.21,6.9,.12,.42,.51,'#e0b698');
  add(2.3,12.7,.55,2.2,.07,'#a7a4ba',-.4);
  add(2.3,16.05,5.8,.16,.92,'#b79ce9');
  shared=mergeGeometries(pieces);
  pieces.forEach(g=>g.dispose());
  return shared;
}

/** Stream independent stretches of side wall; gaps retain views of the exterior. */
export function createCosmicStationShell(start:number,end:number,low:boolean,material:THREE.MeshStandardMaterial,finiteDetails=true) {
  const step=low?28:19;
  const detailed=!low&&finiteDetails;
  const spans=(detailed?DETAILED_RANGES:RANGES).flatMap(([a,b])=>{
    const from=Math.max(start,a),to=Math.min(end,b);
    if(to<=from)return [];
    return Array.from({length:Math.ceil((to-from)/step)},(_,i)=>[from+i*step,Math.min(to,from+(i+1)*step)] as const);
  });
  if(!spans.length)return null;
  const hull=new THREE.InstancedMesh(shellGeometry(),detailed?withRecessedLamps(material):material,spans.length);
  const matrix=new THREE.Matrix4(), scaled=new THREE.Matrix4();
  const left=new THREE.Vector3(), right=new THREE.Vector3(), up=new THREE.Vector3(), back=new THREE.Vector3(), y=new THREE.Vector3(0,1,0);
  const center=new THREE.Vector3();
  const at=(s:number,out:THREE.Vector3)=>{
    const f=trackFrame('cosmic',s,true);
    out.set(f.point.x+f.right[0]*OFFSET,f.point.y+f.right[1]*OFFSET,f.point.z+f.right[2]*OFFSET);
  };
  spans.forEach(([from,to],i)=>{
    at(from,left);at(to,back);
    center.addVectors(left,back).multiplyScalar(.5);
    back.sub(left);
    scaled.makeScale(1,detailed?frontageRoof(from):1,back.length()+.03);
    back.normalize().negate();
    right.crossVectors(y,back).normalize();
    up.crossVectors(back,right).normalize();
    hull.setMatrixAt(i,matrix.makeBasis(right,up,back).multiply(scaled).setPosition(center));
  });
  hull.name='Cosmic orbital station outer shell';
  hull.userData.batchCount=spans.length; // streamed chunk owns the instance matrix, not shellGeometry()
  hull.instanceMatrix.needsUpdate=true;
  hull.computeBoundingSphere();
  const chunk=new THREE.Group();
  chunk.name='Cosmic station shell';
  chunk.add(hull);
  return chunk;
}
