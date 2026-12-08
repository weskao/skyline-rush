import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const ATLAS_SCENERY_WARMUP = { taipei: ['boulevard-palm'] };

// Reference-led roadside ribbons; swap existing slots, never add objects or materials.
/** @type {Record<string, [number,number,number,string[]]>} */
const ATLAS_CORRIDORS = {
  taipei:[7200,9250,1,['banyan','banyan','bus-stop','traffic-light']], // open riverside promenade
  alpine:[3060,4780,-1,['rail-track','rail-track','signal','maintenance-hut']], // separate rack railway
  coastal:[4700,6450,1,['sea-wall','sea-wall','dune-grass']], // exposed seawall; remove huts on the sea side
  cosmic:[8520,9900,1,['habitat','antenna','solar-panel','solar-panel','solar-panel','solar-panel']], // service infrastructure toward docking
};
export const atlasCorridor = id => ATLAS_CORRIDORS[id] ?? [0,0,0,[]];

export function boulevardTree(item,id,chunk,solid){
  if(id!=='taipei'||item.side!==1||item.slot!==0||item.distance<116||item.distance>=1700||solid(item)) return null;
  return {...item,kind:'boulevard-palm',offset:22+(chunk%3)};
}

function royalPalmFrond(){
  const rows=[[0,0,.025],[.19,.16,.17],[.44,.24,.235],[.68,.12,.19],[.86,-.12,.095],[1,-.41,.012]];
  const points=[],indices=[];
  for (const layer of [0,1]) for(const [x,y,w] of rows) points.push(x,y-layer*.015,-w,x,y-layer*.015,w);
  const base=rows.length*2;
  for(let row=0;row<rows.length-1;row++){
    const a=row*2;
    indices.push(a,a+1,a+2,a+1,a+3,a+2,base+a,base+a+2,base+a+1,base+a+1,base+a+2,base+a+3);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

let sharedPalm;
export function boulevardPalm(material){
  if(!sharedPalm){
    const frond=royalPalmFrond(), pieces=[], colors=new THREE.Color();
    const bake=(geometry,color)=>{
      geometry.deleteAttribute('uv');
      colors.set(color);
      const count=geometry.getAttribute('position').count, rgb=new Float32Array(count*3);
      for(let i=0;i<count;i++)colors.toArray(rgb,i*3);
      geometry.setAttribute('color',new THREE.BufferAttribute(rgb,3));
      geometry.clearGroups();
      pieces.push(geometry);
    };
    bake(new THREE.CylinderGeometry(.44,.46,12.1,8).translate(0,6,0),'#635944');
    bake(new THREE.CylinderGeometry(.62,.64,1.46,8).translate(0,11.92,0),'#416650');
    for(let i=0;i<7;i++){
      const a=i*Math.PI*2/7;
      bake(frond.clone().scale(5.45+(i%3)*.48,4.05,2.7)
        .rotateY(-a).translate(0,12.58+(i%2)*.34,0),'#507055');
    }
    sharedPalm=mergeGeometries(pieces);
    for(const piece of pieces)piece.dispose();
    frond.dispose();
  }
  const tree=new THREE.Mesh(sharedPalm,material);
  tree.name='Taipei royal palm with arched fronds';
  return tree;
}
