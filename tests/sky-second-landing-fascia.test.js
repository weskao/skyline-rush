import assert from 'node:assert/strict';
import test from 'node:test';
import {Matrix4,Scene,Vector3} from 'three';
import {createSkyScene} from '../src/sky-scene.js';
import {SKY_JUMPS,skyFrame,skyGapAt} from '../src/sky-track.ts';

test('second receiving edge supports one decorative fascia inside the solid deck, not the gap',()=>{
  const scene=createSkyScene(new Scene());
  const rail=scene.parts.group.children.find(o=>o.isInstancedMesh&&o.material===scene.parts.trim.rails);
  const mat=new Matrix4(), world=new Vector3();
  const slot=(distance,end)=>2*(Math.round(end/10)*10-10-Math.max(0,Math.floor((distance-140)/10)*10))/10;
  try{
    const end=SKY_JUMPS[1].gapTo;
    assert.equal(end,5790);
    assert.ok(skyGapAt(end-.05,false)&&!skyGapAt(end+.05,false));
    const expected=skyFrame(end+.39,false);
    const point=new Vector3(expected.point.x,expected.point.y,expected.point.z).addScaledVector(new Vector3(...expected.up),-.86);
    scene.update(5750,'high',false);
    assert.equal(rail.count,360);
    rail.getMatrixAt(slot(5750,end),mat);
    assert.ok(world.setFromMatrixPosition(mat).distanceTo(point)<.01,'second fascia reuses last parked gap slot');
    const lip=skyFrame(end,false), origin=new Vector3(lip.point.x,lip.point.y,lip.point.z);
    const forward=new Vector3(...lip.forward), right=new Vector3(...lip.right), up=new Vector3(...lip.up);
    for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5]){
      const p=new Vector3(x,y,z).applyMatrix4(mat).sub(origin);
      assert.ok(p.dot(forward)>.05,'no corner enters the jump gap');
      assert.ok(p.dot(up)<-.13,'below the playable road');
      assert.ok(Math.abs(p.dot(right))<12,'no side intrusion or post substitution');
    }
    const baseline=mat.elements.slice();
    scene.update(5750,'medium',false);rail.getMatrixAt(slot(5750,end),mat);assert.deepEqual(mat.elements,baseline);
    scene.update(5750,'low',false);rail.getMatrixAt(slot(5750,end),mat);
    assert.ok(world.setFromMatrixPosition(mat).y<point.y-100);
    scene.update(5750,'high',true);rail.getMatrixAt(slot(5750,end),mat);assert.notDeepEqual(mat.elements,baseline);
    const third=SKY_JUMPS[2].gapTo;
    scene.update(6560,'high',false);rail.getMatrixAt(slot(6560,third),mat);
    assert.ok(world.setFromMatrixPosition(mat).y<skyFrame(third,false).point.y-100,'third control still parked');
  }finally{scene.dispose();}
});
