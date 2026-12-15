import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { trackFrame } from '../src/track-paths.ts';
import { detailPlan } from '../src/world-tour-scene.js';
import * as grounds from '../src/taipei-daylight-ground.ts';
import { createTaipeiRaceRoadside } from '../src/taipei-race-roadside.ts';

test('market-side paving meets existing stall anchors while keeping all Taipei lanes clear',()=>{
  assert.equal(typeof grounds.createTaipeiMarketGeometry,'function');
  const geometry=grounds.createTaipeiMarketGeometry(),material=new MeshBasicMaterial(),mesh=new Mesh(geometry,material);
  const ray=new Raycaster(undefined,new Vector3(0,-1,0),0,1.2);
  let sampled=0;
  try{
    for(let chunk=38;chunk<=58;chunk++)for(const item of detailPlan('taipei',chunk,'high')){
      if(item.kind!=='market-stall')continue;
      const f=trackFrame('taipei',item.distance,true);
      for(const dx of [-3.79,3.79]){
        const lateral=item.side*item.offset+dx*item.size;
        if(Math.abs(lateral)<=18.66)continue; // original sidewalk already reaches that foot.
        ray.ray.origin.set(f.point.x,f.point.y,f.point.z)
          .addScaledVector(new Vector3(...f.right),lateral).addScaledVector(new Vector3(...f.up),.65);
        const hit=ray.intersectObject(mesh)[0];
        assert.ok(hit && hit.distance>.54 && hit.distance<.84,
          `ground must support the scenery anchor at ${item.distance} / ${lateral}`);
        sampled++;
      }
    }
    assert.ok(sampled>=58);
    for(let s=4650;s<=6800;s+=10){
      const f=trackFrame('taipei',s,true);
      for(const x of [-12,0,12]){
        ray.ray.origin.set(f.point.x,f.point.y+.65,f.point.z).addScaledVector(new Vector3(...f.right),x);
        assert.equal(ray.intersectObject(mesh).length,0);
      }
    }
  } finally {geometry.dispose();material.dispose();}
});

test('only one Taipei paving band is visible in finite Medium/High, Low and Endless do not draw either',()=>{
  const root=new Group(),scene=createTaipeiRaceRoadside(root);
  const ground=()=>root.getObjectByName('Taipei temple market ground');
  try{
    scene.update('taipei',5120,'low',0,true,false);
    assert.equal(ground(),undefined);
    scene.update('taipei',5120,'medium',0,true,true);
    assert.equal(ground(),undefined);
    scene.update('taipei',5120,'medium',0,true,false);
    const mesh=ground();
    assert.ok(mesh?.visible&&mesh.material.depthWrite&&!mesh.material.transparent&&!mesh.material.map);
    scene.update('taipei',5340,'high',0,true,false);
    assert.equal(ground(),mesh);
    scene.update('taipei',6830,'high',0,true,false);
    assert.equal(ground(),mesh,'market exit shares the existing ground mesh');
    scene.update('taipei',7260,'high',0,true,false);
    assert.ok(!ground(),'release the market ground once it is outside the section');
    scene.update('taipei',5340,'high',0,true,false);
    assert.ok(ground()?.visible && ground()!==mesh,'visiting the market again builds only the visible mesh');
    scene.update('taipei',5340,'low',0,true,false);
    assert.ok(!ground(),'Low cannot retain a hidden market-only geometry');
    scene.update('taipei',4100,'high',0,true,false);
    assert.equal(mesh.visible,false);
    assert.equal(root.getObjectByName('Taipei daylight block ground').visible,true);
    scene.update('alpine',4100,'high',0,true,false);
    assert.equal(ground(),undefined);
  }finally{scene.dispose();}
});

test('narrow market exit supports the existing tree and shop rows without entering the tunnel',()=>{
  const geometry=grounds.createTaipeiMarketGeometry(),material=new MeshBasicMaterial(),mesh=new Mesh(geometry,material);
  const ray=new Raycaster(undefined,new Vector3(0,-1,0),0,1.2);
  const at=(station,x)=>{
    const f=trackFrame('taipei',station,true);
    ray.ray.origin.set(f.point.x,f.point.y,f.point.z).addScaledVector(new Vector3(...f.right),x).addScaledVector(new Vector3(...f.up),.65);
    return ray.intersectObject(mesh)[0];
  };
  try{
    for(const [s,x] of [[6642,23],[6792,23],[6700,-38],[6735,-39]])assert.ok(at(s,x),'ground existing anchor '+s+' / '+x);
    for(const [s,x] of [[6735,56],[6910,20],[6928,-20],[7040,24],[6740,12]])assert.equal(at(s,x),undefined);
    assert.equal(geometry.index.count/3,1044,'reuse one mesh with a bounded 144 triangle extension');
  }finally{geometry.dispose();material.dispose();}
});
