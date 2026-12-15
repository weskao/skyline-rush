import assert from 'node:assert/strict';
import test from 'node:test';
import {Matrix4,Scene,Vector3} from 'three';
import {createSkyScene} from '../src/sky-scene.js';
import {SKY_JUMPS,skyFrame,skyGapAt} from '../src/sky-track.ts';

test('third receiver has a narrower recessed underside in its own right parked gap slot',()=>{
  const scene=createSkyScene(new Scene());
  const rail=scene.parts.group.children.find(o=>o.isInstancedMesh&&o.material===scene.parts.trim.rails);
  const m=new Matrix4(),p=new Vector3();
  try{
    const end=SKY_JUMPS[2].gapTo, at=6558;
    assert.equal(end,6600);
    assert.ok(skyGapAt(6599.9,false)&&!skyGapAt(6600.1,false));
    const first=Math.max(0,Math.floor((at-140)/10)*10);
    const slot=2*(6590-first)/10+1;
    scene.update(at,'high',false);
    rail.getMatrixAt(slot,m);
    const dims=new Vector3().setFromMatrixScale(m).toArray();
    assert.ok(dims.every((d,i)=>Math.abs(d-[17.4,.96,1.36][i])<.001),'third support is narrower and set back, not a repeated wide fascia');
    const f=skyFrame(end,false), o=new Vector3(f.point.x,f.point.y,f.point.z);
    for(const a of [-.5,.5])for(const b of [-.5,.5])for(const c of [-.5,.5]){
      p.set(a,b,c).applyMatrix4(m).sub(o);
      assert.ok(p.dot(new Vector3(...f.forward))>.09,'solid receiving deck only');
      assert.ok(p.dot(new Vector3(...f.up))<-.40,'recessed below driving surface');
      assert.ok(Math.abs(p.dot(new Vector3(...f.right)))<9,'real outboard overhang');
    }
    const live=m.elements.slice();
    rail.getMatrixAt(slot-1,m);assert.ok(p.setFromMatrixPosition(m).y<f.point.y-100,'left parked slot remains untouched');
    scene.update(at,'medium',false);rail.getMatrixAt(slot,m);assert.deepEqual(m.elements,live);
    scene.update(at,'low',false);rail.getMatrixAt(slot,m);assert.ok(p.setFromMatrixPosition(m).y<f.point.y-100);
    scene.update(at,'high',true);rail.getMatrixAt(slot,m);assert.notDeepEqual(m.elements,live);
  }finally{scene.dispose();}
});
