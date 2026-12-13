import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3,Raycaster,Mesh} from 'three';
import {createTaipeiRaceRoadside} from '../src/taipei-race-roadside.ts';
import {trackFrame} from '../src/track-paths.ts';

test('the gate plaza meets the sidewalk and fills the background with one opaque, scoped mesh',()=>{
  const parent=new Group(),stage=createTaipeiRaceRoadside(parent);
  const name='Taipei gate plaza ground';
  const update=(distance,quality='high',endless=false,track='taipei')=>stage.update(track,distance,quality,0,true,endless);
  try {
    update(2180,'low');
    assert.equal(parent.getObjectByName(name),undefined);
    update(2180);
    const plaza=parent.getObjectByName(name);
    assert.ok(plaza instanceof Mesh,'the exposed plaza on either side is paved, not just distant blue sky');
    assert.ok(plaza.visible&&plaza.material.depthWrite&&!plaza.material.transparent);
    assert.equal(plaza.material.map,null);
    const p=plaza.geometry.attributes.position;
    assert.equal(p.count,540);
    assert.equal(plaza.geometry.index.count,2544);
    assert.equal(plaza.geometry.attributes.color.count,p.count);
    const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
    for(const m of [1900,2050,2180,2510,2675]){
      const f=trackFrame('taipei',m,true);
      for(const offset of [-80,-42,-22,0,22,42,80]){
        const origin=ray.ray.origin;
        origin.set(f.point.x,f.point.y+8,f.point.z).addScaledVector(new Vector3(...f.right),offset);
        const hit=ray.intersectObject(plaza)[0];
        assert.equal(Boolean(hit),offset!==0,'both outer plazas are present with a fully open racing lane');
        if(hit)assert.ok(origin.y-hit.point.y>7.9&&origin.y-hit.point.y<9.15,'surface lies below the adjacent sidewalk');
      }
    }
    ray.far=1.6;
    for(let m=0;m<=10220;m+=10){
      const f=trackFrame('taipei',m,true),right=new Vector3(...f.right);
      for(const x of [-12,-6,0,6,12]){
        ray.ray.origin.set(f.point.x,f.point.y+.72,f.point.z).addScaledVector(right,x);
        assert.equal(ray.intersectObject(plaza).length,0,`lane ${x} at ${m} m remains clear`);
      }
    }
    update(2180,'medium');
    assert.equal(parent.getObjectByName(name),plaza,'reuse mesh when two tiers share geometry');
    update(2900);
    assert.equal(parent.getObjectByName(name),plaza);
    update(2980);
    assert.equal(parent.getObjectByName(name),undefined);
    update(2180,'high',true);
    assert.equal(parent.getObjectByName(name),undefined);
    update(2180,'high',false,'alpine');
    assert.equal(parent.getObjectByName(name),undefined);
  }finally{stage.dispose();}
});
