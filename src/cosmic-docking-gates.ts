import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { trackFrame } from './track-paths.ts';

import { COSMIC_DOCK_STATIONS, COSMIC_DOCK_LAMPS } from './cosmic-docking-layout.ts';
const DOCK_PODIUM_WINDOWS = [[30.2,13.4,26.52,4.1],[37,13.4,26.52,5.1]] as const;
const gateGeometry=new Map<boolean,THREE.BufferGeometry>();
const lampMaterials=new WeakMap<THREE.MeshStandardMaterial,THREE.MeshStandardMaterial>();

function withWarmLamps(base:THREE.MeshStandardMaterial):THREE.MeshStandardMaterial {
  const cached=lampMaterials.get(base);
  if(cached)return cached;
  // The gate mesh already carries warm lens colors; emit from those faces
  // without adding a light source, separate draw, or transparent overlay.
  const lamps=base.clone();
  lamps.vertexColors=true;
  lamps.customProgramCacheKey=()=> 'cosmic-docking-lenses-cladding-interior-window-roof-spill-ribs';
  lamps.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 vDockingLocal;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvDockingLocal = position;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec3 vDockingLocal;')
      .replace('#include <color_fragment>',`
      #include <color_fragment>
      #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
      // Break up only the opaque right-hand service podium. Leave the
      // approach face of the portal, roof, flight aperture and lenses alone.
      vec3 dockFace=vec3(vDockingLocal.xy,abs(vDockingLocal.z));
      float dockApproach=1.-smoothstep(.04,.16,abs(dockFace.z-26.5));
      float dockOutside=(1.-smoothstep(.04,.16,abs(dockFace.x-42.)))
        *(1.-smoothstep(25.5,26.45,dockFace.z));
      float dockHousingBounds=smoothstep(26.05,26.85,dockFace.x)
        *smoothstep(1.6,2.25,dockFace.y)*(1.-smoothstep(16.9,17.7,dockFace.y));
      vec2 dockHousingTile=vec2(mix(dockFace.x,vDockingLocal.z,dockOutside),dockFace.y)/vec2(5.1,3.6);
      vec2 dockHousingAA = fwidth(dockHousingTile);
      dockHousingTile.x+=mod(floor(dockHousingTile.y),2.)*.5;
      vec2 dockHousingEdge=abs(fract(dockHousingTile+.5)-.5);
      float dockJointFade=1.-smoothstep(.10,.36,max(dockHousingAA.x,dockHousingAA.y));
      vec2 dockJoint=1.-smoothstep(vec2(.025),vec2(.075)+dockHousingAA,dockHousingEdge);
      float dockTone=sin(dot(floor(dockHousingTile),vec2(2.19,1.42)));
      float dockCladding=max(dockApproach,dockOutside)*dockHousingBounds
        *(1.-smoothstep(.28,.49,vColor.r-vColor.b));
      diffuseColor.rgb *= 1. + dockCladding*dockJointFade*
        (.15*dockTone-.54*max(dockJoint.x,dockJoint.y));
      // Local warm spill under the two real podium lenses; not a scene light.
      // The narrow signed mask omits the lens planes and the rear of either bay.
      const vec2 dockWindowCenters=vec2(${DOCK_PODIUM_WINDOWS.map(w=>w[0].toFixed(1)).join(', ')});
      const vec2 dockWindowSpan=vec2(${DOCK_PODIUM_WINDOWS.map(w=>(w[3]/2).toFixed(2)).join(', ')});
      const float dockWindowLevel=${DOCK_PODIUM_WINDOWS[0][1].toFixed(1)};
      float dockWindowSpillFace=1.-smoothstep(.008,.018,abs(vDockingLocal.z-26.5));
      float belowWindow=clamp(dockWindowLevel-vDockingLocal.y,0.,5.);
      vec2 windowDif=abs(vec2(vDockingLocal.x)-dockWindowCenters);
      vec2 windowReach=1.-smoothstep(dockWindowSpan*.55+dockWindowSpan*.12*belowWindow,
        dockWindowSpan+.62+.33*belowWindow,windowDif);
      float dockWindowDown=smoothstep(.12,.47,belowWindow)*(1.-smoothstep(2.45,4.95,belowWindow));
      float dockWindowSpill=dockWindowSpillFace*dockWindowDown*max(windowReach.x,windowReach.y)
        *(1.-smoothstep(151.,270.,length(vViewPosition)));
      diffuseColor.rgb += vec3(.197,.084,.027)*dockWindowSpill;
      // The inward faces of the existing legs and underside of the roof
      // share one repeating alloy panel finish. The lens and portal lips
      // sit at different heights/planes and remain as authored.
      float innerSide = (1.-smoothstep(.028,.086,abs(abs(vDockingLocal.x)-19.15)))
        *smoothstep(2.0,2.55,vDockingLocal.y)*(1.-smoothstep(19.0,20.3,vDockingLocal.y))
        *smoothstep(.61,.83,abs(vDockingLocal.y-4.2));
      float innerRoof = (1.-smoothstep(.022,.085,abs(vDockingLocal.y-22.6)))
        *smoothstep(1.3,2.1,abs(vDockingLocal.x))*(1.-smoothstep(16.0,18.7,abs(vDockingLocal.x)));
      float dockInterior=max(innerSide,innerRoof)
        *(1.-smoothstep(21.65,23.6,abs(vDockingLocal.z)))
        *(1.-smoothstep(.22,.42,vColor.r-vColor.b));
      vec2 wallPlate=vec2((vDockingLocal.z+24.)/8.6,vDockingLocal.y/4.75);
      vec2 roofPlate=vec2((vDockingLocal.z+24.)/8.6,abs(vDockingLocal.x)/3.75);
      vec2 panelGrid=mix(wallPlate,roofPlate,innerRoof);
      vec2 panelAA=min(fwidth(panelGrid),vec2(.22));
      vec2 edge=fract(panelGrid + vec2(.43*mod(floor(panelGrid.y),2.),0.));
      float panelGap=max(1.-smoothstep(.026,.075+panelAA.x,abs(edge.x-.50)),
        1.-smoothstep(.022,.061+panelAA.y,abs(edge.y-.50)));
      float panelBevel=max(1.-smoothstep(.014,.045+panelAA.x,abs(edge.x-.605)),
        .72*(1.-smoothstep(.013,.038+panelAA.y,abs(edge.y-.607))));
      // Do not leave faint seams on the far second bay or at skyline distance.
      float panelNear=1.-smoothstep(140.,248.,length(vViewPosition));
      float panelInk=(1.-smoothstep(.11,.29,max(panelAA.x,panelAA.y)))*dockInterior*panelNear;
      float grain=sin(dot(floor(panelGrid),vec2(1.79,2.22)));
      diffuseColor.rgb *= 1.+panelInk*(.18*grain-.53*panelGap);
      diffuseColor.rgb += vec3(.027,.033,.048)*panelInk*panelBevel;
      // Local bounce on the opaque roof beside the four real lamp rows.
      vec4 dockingLampDistance = abs(vec4(vDockingLocal.z) - vec4(${COSMIC_DOCK_LAMPS.map(z=>z.toFixed(1)).join(', ')}));
      float dockingLampGap = min(min(dockingLampDistance.x,dockingLampDistance.y),min(dockingLampDistance.z,dockingLampDistance.w));
      // Structural bands wrap the solid interior, sharing the lamp row
      // locations. They are surface shading, not obstacles or light sources.
      float dockRibFace = dockInterior * panelNear;
      float dockRibAA = clamp(fwidth(vDockingLocal.z),.05,.50);
      float dockRibMask = dockRibFace * (1.-smoothstep(.40,.69+dockRibAA,dockingLampGap));
      float dockRibBevel = dockRibFace
        * (1.-smoothstep(.025,.11+dockRibAA,abs(dockingLampGap-.43)));
      float dockRibCorner = max(innerSide*smoothstep(11.,16.4,vDockingLocal.y),
        innerRoof*smoothstep(6.,14.8,abs(vDockingLocal.x)));
      float dockRibHighlight = dockRibBevel * dockRibCorner;
      diffuseColor.rgb *= 1. - .47*dockRibMask;
      diffuseColor.rgb += vec3(.15,.103,.068)*dockRibBevel;
      float dockingCeilingPool = innerRoof*dockInterior*panelNear
        *(1.-smoothstep(1.4,6.7,dockingLampGap))*(1.-smoothstep(4.8,15.2,abs(vDockingLocal.x)));
      diffuseColor.rgb += vec3(.126,.071,.028)*dockingCeilingPool;
      #endif
      `)
      .replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
      float dockingLamp=smoothstep(.60,.80,vColor.r) *
        smoothstep(.33,.58,vColor.r-vColor.b) * smoothstep(.21,.39,vColor.g);
      totalEmissiveRadiance += dockingLamp * vec3(.94,.49,.18);
      // Align segmented warm trim with the straight and sloped lips of the
      // existing portal ends. The side housing and bay interior stay opaque.
      float dockingEndFace=1.-smoothstep(.13,.42,abs(abs(vDockingLocal.z)-24.06));
      float bayX=abs(vDockingLocal.x), bayY=vDockingLocal.y;
      float trimAA=clamp(fwidth(bayX)+fwidth(bayY),.045,.32);
      float dockLeg=(1.-smoothstep(.12,.31+trimAA,abs(bayX-19.60)))
        *smoothstep(2.5,3.3,bayY)*(1.-smoothstep(17.55,18.05,bayY));
      float dockBend=(1.-smoothstep(.12,.36+trimAA,abs(bayY-(23.25-.89*(bayX-13.5)))))
        *smoothstep(13.25,13.55,bayX)*(1.-smoothstep(19.55,19.85,bayX));
      float dockLintel=(1.-smoothstep(.13,.38+trimAA,abs(bayY-23.25)))
        *(1.-smoothstep(13.30,13.65,bayX));
      float dockSegments=1.-smoothstep(.37,.47,abs(fract((bayX+bayY*.56)/5.4)-.5));
      float dockingPortalTrim=dockingEndFace*max(dockLeg,max(dockBend,dockLintel))*dockSegments;
      totalEmissiveRadiance += dockingPortalTrim * vec3(.88,.48,.18);
      totalEmissiveRadiance += dockingCeilingPool * vec3(.068,.031,.011);
      totalEmissiveRadiance += dockRibHighlight * vec3(.245,.118,.041);
      #endif
    `);
  };
  lampMaterials.set(base,lamps);
  const release=()=>{
    lampMaterials.delete(base);
    base.removeEventListener('dispose',release);
    lamps.dispose();
  };
  base.addEventListener('dispose',release);
  return lamps;
}


function geometry(enclosed:boolean){
  const reused=gateGeometry.get(enclosed);
  if(reused)return reused;
  const depth=enclosed?48:8;
  const pieces: THREE.BufferGeometry[]=[];
  const addPart=(part:THREE.BufferGeometry,tint:string)=>{
    const color=new THREE.Color(tint),count=part.getAttribute('position').count;
    const tints=new Float32Array(count*3);
    for(let i=0;i<count;i++)color.toArray(tints,i*3);
    part.setAttribute('color',new THREE.BufferAttribute(tints,3));
    pieces.push(part);
  };
  const add=(x:number,y:number,z:number,w:number,h:number,d:number,tint:string,angle=0)=>
    addPart(new THREE.BoxGeometry(w,h,d).rotateZ(angle).translate(x,y,z),tint);
  for(const side of [-1,1]){
    add(side*22,10.9,0,5.7,22.4,depth,'#414658');
    add(side*22,.85,0,7.4,1.7,enclosed?48.4:9,'#77788d');
    add(side*22,10,enclosed?24.08:4.07,2.9,11.1,.32,'#585973');
    add(side*19,12.8,enclosed?24.08:3.8,.22,7.3,.30,'#e2ab75');
    add(side*18.5,21.8,0,9.6,4,enclosed?47.6:7.6,'#68657d',side*-.53);
  }
  add(0,24.7,0,44,4.2,enclosed?48.2:8.1,'#555971');
  add(0,27.15,0,35,.85,enclosed?46:8.1,'#8b879d');
  if(enclosed){
    for(const z of COSMIC_DOCK_LAMPS)add(0,22.48,z,9,.2,2.1,'#ffd69c');
    for(const side of [-1,1])for(const [rise,height,tint] of [
      [4.2,1.05,'#2d344d'],[11.6,.19,'#bc967a'],
    ] as const){
      addPart(new THREE.PlaneGeometry(45,height).rotateY(-side*Math.PI/2)
        .translate(side*19.12,rise,0),tint);
    }
    // The reference's right-hand station steps back from the entrance to the
    // equipment crown. Every volume stays beyond a leg or above the old roof.
    add(34,8.9,0,16,18,53,'#505568');
    add(31,20.6,-2,12,10.2,43,'#666777');
    add(19,28.9,-5,24,4.8,33,'#5a5e72');
    add(23,32.8,-9,11,4.9,21,'#454d62');
    add(35,17.8,0,14,.65,53.2,'#858596');
    // Opaque lenses reuse the warm roof-lamp material and do not emit light
    // onto the road. Face them toward the forward racing approach (+Z).
    for(const [x,y,z,width] of [...DOCK_PODIUM_WINDOWS,
      [31,20.3,19.52,6.6],[18.5,29.4,11.52,7.2]] as const){
      addPart(new THREE.PlaneGeometry(width,.47).translate(x,y,z),'#edba76');
    }
  }else{
    for(const x of [-13,0,13])add(x,22.52,0,5.4,.23,3.4,'#edc49b');
  }
  const combined=mergeGeometries(pieces);
  pieces.forEach(piece=>piece.dispose());
  gateGeometry.set(enclosed,combined);
  return combined;
}

/** Visual docking structures only. The crossmember is above the 12 m flight
 * ceiling, and the legs stand beyond the full runway and its curbs. */
export function createCosmicDockingGates(start:number,end:number,material:THREE.MeshStandardMaterial,enclosed=true) {
  const stations=COSMIC_DOCK_STATIONS.filter(s=>s>=start&&s<end);
  if(!stations.length)return null;
  const gates=new THREE.InstancedMesh(geometry(enclosed),enclosed?withWarmLamps(material):material,stations.length);
  const matrix=new THREE.Matrix4(), right=new THREE.Vector3(), up=new THREE.Vector3(), forward=new THREE.Vector3();
  for(const [i,s] of stations.entries()){
    const frame=trackFrame('cosmic',s,true);
    const {x,y,z}=frame.point;
    matrix.makeBasis(right.fromArray(frame.right),up.fromArray(frame.up),forward.fromArray(frame.forward).negate());
    gates.setMatrixAt(i,matrix.setPosition(x,y,z));
  }
  gates.name='Cosmic docking bay frames';
  gates.userData.batchCount=stations.length; // release local instance buffers without touching the shared hull
  gates.instanceMatrix.needsUpdate=true;
  gates.computeBoundingSphere();
  return gates;
}
