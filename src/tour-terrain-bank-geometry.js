import * as THREE from 'three';
import { prepareCoastalTerrainBank } from './coastal-cliff-relief.ts';
import { setAlpineSlopeMask } from './alpine-granite-relief.ts';
import { styleAlpineTerrain } from './alpine-granite-terrain.ts';

// Terrain finishers can extend the source arrays before positions and normals are uploaded.
/** @param {{trackId:string,vertices:number[],index:number[],start:number,end:number,side:number,rowCount:number,low:boolean,packed:boolean,finiteDetails:boolean,level:string}} bank */
export function buildTourTerrainBankGeometry({trackId,vertices,index,start,end,side,rowCount,low,packed,finiteDetails,level}) {
  const geometry=new THREE.BufferGeometry();
  geometry.userData.baseTerrainVertices=vertices.length/3;
  const alpineRelief=trackId==='alpine'&&packed&&!low&&finiteDetails;
  const rackFascia=alpineRelief&&side===-1?[]:undefined;
  if(trackId==='alpine')geometry.setAttribute('color',styleAlpineTerrain(vertices,index,start,end,side,low,finiteDetails,level==='medium',rackFascia));
  if(trackId==='coastal')geometry.setAttribute('color',prepareCoastalTerrainBank(vertices,index,start,end,side,rowCount,packed&&!low&&finiteDetails));
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  if(alpineRelief)setAlpineSlopeMask(geometry,rackFascia);
  return geometry;
}
