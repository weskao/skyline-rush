import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Raycaster,Vector3} from 'three';
import {createSceneryKit,terrainHeight} from '../src/world-tour-scenery.js';
import {detailPlan} from '../src/world-tour-scene.js';
import {detailSetPlan} from '../src/world-tour-details.js';
import {coastalBayPostGeometry} from '../src/coastal-bay-posts.ts';
import {trackFrame} from '../src/track-paths.ts';

test('Coastal bay path markers are grounded outside the road in the same opaque bank draw',()=>{
 const kit=createSceneryKit(),n=75, terrain=(i,low,finite)=>kit.terrain('coastal',i,low,true,null,true,finite);
 const groups=[terrain(n,false,true),terrain(n,false,false),terrain(n,true,true),terrain(n,true,false),terrain(n+1,false,true)];
 try {
  const [bank,raw,low,lowRaw,next]=groups.map(g=>g.children[0]);
  const g=bank.geometry, p=g.attributes.position, posts=g.userData.coastalBayPosts;
  assert.ok(Array.isArray(posts)&&posts.length>0,'add visible inland verge markers in this bay chunk');
  assert.equal(groups[0].children.length,1);
  assert.equal(bank.material.transparent,false);
  assert.deepEqual(p.array.slice(0,3*raw.geometry.attributes.position.count),raw.geometry.attributes.position.array);
  assert.deepEqual(low.geometry.attributes.position.array,lowRaw.geometry.attributes.position.array);
  assert.equal(raw.geometry.userData.coastalBayPosts,undefined);
  assert.equal(low.geometry.userData.coastalBayPosts,undefined);
  assert.equal(g.attributes.coastalPathSite.count,p.count);
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,5);
  for(const mark of posts){
   const frame=trackFrame('coastal',mark.s,true),right=new Vector3(...frame.right);
   const center=new Vector3(...[frame.point.x,frame.point.y,frame.point.z]);
   const foot=new Vector3().fromBufferAttribute(p,mark.start);
   const cap=new Vector3().fromBufferAttribute(p,mark.end-1);
   assert.ok(-foot.clone().sub(center).dot(right)>18);
   assert.ok(-foot.clone().sub(center).dot(right)<21);
   assert.ok(!next.geometry.userData.coastalBayPosts?.some(n=>n.s===mark.s));
   ray.ray.origin.copy(foot);ray.ray.origin.y+=2.1;
   const hit=ray.intersectObject(raw,false)[0];
   assert.ok(hit&&foot.y<=hit.point.y+.05&&cap.y>hit.point.y+.2&&cap.y<hit.point.y+1.55);
  }
 }finally{for(const g of groups)for(const m of g.children)m.geometry.dispose();kit.dispose();}
});

test('every bay marker across the last 1.8 km is supported by its actual paired-bank triangles',()=>{
 const kit=createSceneryKit(), seen=new Set();
 const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,8);
 try{
  for(let chunk=70;chunk<=85;chunk++){
   const make=(c,finite)=>kit.terrain('coastal',c,false,true,null,true,finite).children[0];
   const fine=make(chunk,true),plain=[make(chunk-1,false),make(chunk,false),make(chunk+1,false)];
   try{
    const geo=fine.geometry,p=geo.attributes.position, markers=geo.userData.coastalBayPosts??[];
    for(const q of markers){
     assert.ok(q.s>=chunk*120&&q.s<(chunk+1)*120&&!seen.has(q.s));
     seen.add(q.s);
     const foot=new Vector3().fromBufferAttribute(p,q.start),cap=new Vector3().fromBufferAttribute(p,q.end-1);
     ray.ray.origin.copy(cap);ray.ray.origin.y+=2;
     const hit=ray.intersectObjects(plain,false)[0];
     assert.ok(hit,`post at ${q.s} lacks a surface`);
     assert.ok(foot.y<hit.point.y+.01,`post at ${q.s} floats`);
     assert.ok(cap.y-hit.point.y>.24&&cap.y-hit.point.y<1.53,`post size at ${q.s}`);
    }
   }finally{for(const mesh of [fine,...plain])mesh.geometry.dispose();}
  }
  assert.ok(seen.size>=26&&seen.size<=38);
  assert.ok(Math.max(...seen)>10150&&Math.max(...seen)<10226);
 }finally{kit.dispose();}
});

test('Coastal bay marker openings keep the existing inland scenery unobstructed',()=>{
 const kit=createSceneryKit(),shape=coastalBayPostGeometry(8420,10230);
 const p=new Vector3(),size=new Vector3(),bounds=new Box3();
 const markers=shape.marks.map(q=>{
  const box=new Box3();for(let j=q.start;j<q.end;j++)box.expandByPoint(p.fromArray(shape.points,3*j));
  return [q.s,box];
 });
 try{
  for(let chunk=69;chunk<=86;chunk++)for(const item of
   [...detailPlan('coastal',chunk,'high',true,true),...detailSetPlan('coastal',chunk,'high',()=>false,true)]){
   if(item.side!==-1)continue;
   const model=kit.build('coastal',item.kind,item.size);
   kit.place(model,'coastal',item.distance,-item.offset,terrainHeight('coastal',item.distance,-1,item.offset));
   model.updateMatrixWorld(true);
   for(const child of model.children)for(const [s,box] of markers){
    if(Math.abs(item.distance-s)>34)continue;
    bounds.setFromObject(child);
    if(!bounds.intersectsBox(box))continue;
    bounds.intersect(box).getSize(size);
    assert.ok(Math.min(size.x,size.y,size.z)<=.05,`marker ${s} overlaps ${item.kind}`);
   }
  }
 }finally{kit.dispose();}
});
