import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Scene, Vector3 } from 'three';
import { createSkyScene } from '../src/sky-scene.js';
import { SKY_JUMPS, skyFrame, skyGapAt } from '../src/sky-track.ts';

test('a decorative fascia reuses one parked instance under the solid first receiving edge, not the gap',()=>{
  const app=createSkyScene(new Scene());
  const rail=app.parts.group.children.find(o=>o.isInstancedMesh&&o.material===app.parts.trim.rails);
  const mat=new Matrix4(), point=new Vector3();
  assert.ok(rail);
  const instance=(distance,quality,endless=false)=>{
    app.update(distance,quality,endless);
    const first=Math.max(0,Math.floor((distance-140)/10)*10);
    return (Math.round(SKY_JUMPS[0].gapTo/10)*10-10-first)/5;
  };
  try {
    const end=SKY_JUMPS[0].gapTo;
    assert.equal(end,4880);
    assert.equal(skyGapAt(end-.01,false),true);
    assert.equal(skyGapAt(end+.01,false),false);
    const slab=instance(4840,'high');
    rail.getMatrixAt(slab,mat);
    assert.equal(rail.count,360);
    const frame=skyFrame(end+.42,false);
    const center=new Vector3(frame.point.x,frame.point.y,frame.point.z).addScaledVector(new Vector3(...frame.up),-1);
    assert.ok(point.setFromMatrixPosition(mat).distanceTo(center)<.01,'decorative slab center matches native banked frame');
    const shape=new Vector3().setFromMatrixScale(mat).toArray();
    assert.ok(shape.every((v,i)=>Math.abs(v-[23.5,1.55,.7][i])<.001));
    const lip=skyFrame(end,false);
    const lipOrigin=new Vector3(lip.point.x,lip.point.y,lip.point.z);
    const forward=new Vector3(...lip.forward), right=new Vector3(...lip.right), up=new Vector3(...lip.up);
    for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5]){
      const corner=new Vector3(x,y,z).applyMatrix4(mat).sub(lipOrigin);
      assert.ok(corner.dot(forward)>.05,'all corners are strictly behind the receiving edge');
      assert.ok(corner.dot(up)<-.18,'no fascia vertex crosses above the original deck contact');
      assert.ok(Math.abs(corner.dot(right))<12,'stay within the visible deck span');
    }
    const m=mat.elements.slice();
    rail.getMatrixAt(slab+1,mat);
    assert.notDeepEqual(mat.elements,m,'other side keeps the existing hidden slot');
    instance(4840,'medium');rail.getMatrixAt(slab,mat);assert.deepEqual(mat.elements,m);
    const wide=instance(4840,'low');rail.getMatrixAt(wide,mat);
    assert.ok(new Vector3().setFromMatrixPosition(mat).y<center.y-100,'Low preserves parked behavior');
    const loop=instance(4840,'high',true);rail.getMatrixAt(loop,mat);
    assert.notDeepEqual(mat.elements,m,'Endless never receives finite directional decoration');
  }finally{app.dispose();}
});
