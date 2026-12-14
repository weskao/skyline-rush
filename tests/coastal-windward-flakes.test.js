import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { detailPlan } from '../src/world-tour-scene.js';
import { createSceneryKit, terrainHeight } from '../src/world-tour-scenery.js';
import { solidParts } from '../src/world-tour-solid-parts.js';
import { trackFrame } from '../src/track-paths.ts';

const feature=await import('../src/coastal-windward-flakes.ts').catch(error=>{
  if(error.code==='ERR_MODULE_NOT_FOUND'&&error.url?.endsWith('/src/coastal-windward-flakes.ts'))return {};
  throw error;
});
const targets=[3382.666574784089,3406.4088950580917,4065.923464360414];
const build=(kit,p)=>{
  const prop=kit.build('coastal',p.kind,p.size);
  kit.place(prop,'coastal',p.distance,p.side*p.offset,terrainHeight('coastal',p.distance,p.side,p.offset,false),true);
  return prop;
};
const clearance=(prop,mesh,item)=>{
  const f=trackFrame('coastal',item.distance,true),v=new Vector3();
  prop.updateMatrixWorld(true);
  let near=Infinity;
  const a=mesh.geometry.attributes.position;
  for(let i=0;i<a.count;i++){
    v.fromBufferAttribute(a,i).applyMatrix4(mesh.matrixWorld);
    near=Math.min(near,-((v.x-f.point.x)*f.right[0]+(v.z-f.point.z)*f.right[2]));
  }
  return near;
};

test('three windward stones flatten into the bank without changing their shared assets or reaching the road',()=>{
  const kit=createSceneryKit();
  const items=[28,33].flatMap(c=>detailPlan('coastal',c,'high',true,true))
    .filter(item=>targets.some(s=>Math.abs(item.distance-s)<.01));
  assert.equal(items.length,3);
  try{
    for(const p of items){
      assert.deepEqual(solidParts('coastal',p),[]);
      const prop=build(kit,p), untouched=build(kit,p), mesh=prop.children.at(-1);
      assert.equal(mesh.geometry.type,'SphereGeometry');assert.equal(prop.children.length,10);
      const old=clearance(prop,mesh,p), others=prop.children.slice(0,-1).map(n=>n.matrix.toArray());
      const g=mesh.geometry, mat=mesh.material, stockPos=g.attributes.position;
      assert.equal(feature.fitCoastalWindwardFlakes?.(prop,'coastal',p,'high',true,terrainHeight),true,'the intended sphere must bed into the windward bank');
      assert.equal(mesh.geometry,g);assert.equal(mesh.material,mat);assert.equal(mesh.geometry.attributes.position,stockPos);
      assert.equal(untouched.children.at(-1).geometry,g);
      assert.deepEqual(untouched.children.at(-1).scale.toArray(),[3,3,3]);
      assert.deepEqual(mesh.scale.toArray(),[2.2,.72,4.75]);
      assert.ok(clearance(prop,mesh,p)>old+1.9);
      assert.deepEqual(prop.children.slice(0,-1).map(n=>n.matrix.toArray()),others);
    }
  }finally{kit.dispose();}
});

test('fresh Low, Endless, opposite, other props and shifted versions keep the stock transform',()=>{
  const kit=createSceneryKit(), source=detailPlan('coastal',28,'high',true,true).find(item=>item.distance===targets[0]);
  assert.ok(source);
  try{
    for(const [id,tier,finite,p] of [
      ['coastal','low',true,source],['coastal','high',false,source],['alpine','high',true,source],
      ['coastal','medium',true,{...source,side:1}],['coastal','high',true,{...source,distance:source.distance+.021}],
      ['coastal','high',true,{...source,slot:3}],['coastal','high',true,{...source,offset:22}],
    ]){
      const prop=build(kit,p), mesh=prop.children.at(-1);
      assert.deepEqual(mesh.scale.toArray(),[3,3,3]);
      feature.fitCoastalWindwardFlakes?.(prop,id,p,tier,finite,terrainHeight);
      assert.deepEqual(mesh.scale.toArray(),[3,3,3]);
    }
  }finally{kit.dispose();}
});
