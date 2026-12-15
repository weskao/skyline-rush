import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {monsoonTerrainMesh as candidate,setMonsoonDrainQuality as set} from '../src/courses/monsoon-terrain-mesh.ts';
import {monsoonFallsAnchor,monsoonFallsYaw,monsoonCascadeAt} from '../src/courses/monsoon-gorge.ts';
import {atlasCorridorClearance} from '../src/track-atlas-placement.ts';
const palette={mud:'#595a43',jungle:'#244e36'}, mat=new T.MeshStandardMaterial({side:T.DoubleSide});
const piece=(fn,from=6720,side=1)=>fn(from,from+240,side,mat,palette,true);
const origin=new T.Vector3(...monsoonFallsAnchor()),up=new T.Vector3(0,1,0),yaw=monsoonFallsYaw();
const dry=monsoonCascadeAt(2).x+monsoonCascadeAt(2).width/2;
const normal=g=>g.attributes.normal.array;
test('only the positive dry outside face changes without wet carrier, route or batch changes',()=>{
 const a=piece(candidate),b=piece(candidate);set([b],true);
 const A=a.geometry,B=b.geometry;
 assert.equal(a.material,b.material);
 assert.deepEqual(A.index.array,B.index.array);
 assert.deepEqual(A.attributes.color.array,B.attributes.color.array);
 const moved=[];
 for(let i=0;i<A.attributes.position.count;i++){
  const p=new T.Vector3().fromBufferAttribute(A.attributes.position,i),q=new T.Vector3().fromBufferAttribute(B.attributes.position,i);
  if(p.equals(q))continue;
  for(const v of [p,q]){
   assert.ok(atlasCorridorClearance('monsoon-ruins',v.x,v.z)>26);
   const l=v.clone().sub(origin).applyAxisAngle(up,-yaw);
   assert.ok(l.x>dry+4,[i,l]);
   assert.ok(l.y>0,[i,l]);
  }
  assert.ok(q.y<=p.y,[i,p.y,q.y]);
  moved.push(i);
 }
 assert.equal(moved.length,10);
 for(const [from,side] of [[6480,1],[6720,-1],[6960,1],[12000,1]]){
  const a=piece(candidate,from,side),b=piece(candidate,from,side);set([b],true);
  assert.deepEqual(a.geometry.attributes.position.array,b.geometry.attributes.position.array);
 }
});
test('Low/fresh other owner exact, no repeated GPU update ranges or buffer churn',()=>{
 const before=piece(candidate),a=piece(candidate),outside=piece(candidate);
 const g=a.geometry,beforePos=before.geometry.attributes.position.array;
 const p=g.attributes.position,n=g.attributes.normal,op=outside.geometry.attributes.position;
 assert.notEqual(p,op);
 for(let i=0;i<4;i++){
  set([a],true); const versions=[p.version,n.version];
  for(let j=0;j<5;j++)set([a],true,j%2===0);
  assert.deepEqual([p.version,n.version],versions);
  assert.equal(g.attributes.position,p);assert.equal(g.attributes.normal,n);
  assert.notDeepEqual(p.array,beforePos);
  assert.deepEqual(op.array,beforePos);assert.deepEqual(normal(outside.geometry),normal(before.geometry));
  set([a],false);assert.deepEqual(p.array,beforePos);assert.deepEqual(n.array,normal(before.geometry));
  assert.equal(p.updateRanges.length,1);assert.equal(n.updateRanges.length,1);
 }
});
