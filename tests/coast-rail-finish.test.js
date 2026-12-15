import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {COAST_PIECES,COAST_FAR_LOD,createCoastModelLayer,coastChunkWindow} from '../src/coast-scenery-glb.ts';
const source=()=>{
 const group=new THREE.Group(), piece=new THREE.BoxGeometry(1,1,1);
 const tiles=[new THREE.Texture(),new THREE.Texture()];
 const steel=new THREE.MeshStandardMaterial({color:new THREE.Color(.53,.55,.56),roughness:.76,metalness:.88,roughnessMap:tiles[0],metalnessMap:tiles[0],normalMap:tiles[1]});
 steel.name='coast_rail_steel';
 const rock=new THREE.MeshStandardMaterial({color:'#8b9676'});
 for(const name of new Set([...COAST_PIECES,...Object.values(COAST_FAR_LOD)])){
  const obj=new THREE.Mesh(piece,name==='guard_rail'||name==='lamp_post'?steel:rock);
  obj.name=name;group.add(obj);
 }
 return {group,piece,tiles,steel,rock};
};
test('+7% W-beams lighten independently from the exact shared steel on the lamps and keep all authored texture bindings',()=>{
 const {group,piece,tiles,steel,rock}=source(), m=createCoastModelLayer(group);
 const rail=m.meshes.find(n=>n.name==='guard_rail').material;
 const lamp=m.meshes.find(n=>n.name==='lamp_post').material;
 try{
  assert.notEqual(rail,steel,'the rail should have a local finish instead of the unchanged shared lamp material');
  assert.equal(lamp,steel);
  for(const k of ['r','g','b'])assert.ok(Math.abs(rail.color[k]/steel.color[k]-1.07)<1e-12,`modest brightness only: ${k}`);
  assert.deepEqual(steel.color.toArray(),[.53,.55,.56]);
  for (const k of ['roughnessMap','metalnessMap','normalMap','roughness','metalness','map','customProgramCacheKey'])assert.equal(rail[k],steel[k]);
 }finally{m.dispose();piece.dispose();tiles.forEach(t=>t.dispose());steel.dispose();rock.dispose();}
});

test('the optional guardrail finish is owned by the Coast scene layer and Low has no model window',()=>{
 const {group,piece,tiles,steel,rock}=source(), layer=createCoastModelLayer(group);
 const rail=layer.meshes.find(n=>n.name==='guard_rail');
 const lamp=layer.meshes.find(n=>n.name==='lamp_post');
 let sourceDisposes=0,railDisposes=0;
 steel.addEventListener('dispose',()=>sourceDisposes++);
 rail.material.addEventListener('dispose',()=>railDisposes++);
 try {
  assert.equal(rail.geometry,lamp.geometry);
  assert.equal(lamp.material,steel);
  assert.equal(coastChunkWindow(500,'low'),null);
  layer.dispose();
  layer.dispose();
  assert.equal(sourceDisposes,0);
  assert.equal(railDisposes,1);
 }finally{piece.dispose();tiles.forEach(t=>t.dispose());steel.dispose();rock.dispose();}
});
