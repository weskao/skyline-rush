import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Scene,Vector3} from 'three';
import {classicRoadRoute} from '../src/classic-road-routes.ts';
import {createClassicTrackScenery} from '../src/classic-track-scenery.ts';
import {canyonMesaAt} from '../src/canyon-mesa-scenery.ts';

test('Canyon finish sweep keeps tall rock inland and the outside view open, using the same rock instances',()=>{
  assert.equal(canyonMesaAt(7500),undefined);
  assert.equal(canyonMesaAt(10240),undefined);
  const scenery=createClassicTrackScenery(new Scene());
  const route=classicRoadRoute('canyon');
  try{
    const [body,trim,accent]=scenery.groups.canyon.children;
    assert.equal(scenery.groups.canyon.children.length,4);
    assert.ok(body.isInstancedMesh&&trim.isInstancedMesh&&accent.isInstancedMesh);
    const a=new Matrix4(),b=new Matrix4(), p=new Vector3();
    let cliffs=0, outlets=0;
    for(let s=7560;s<=10140;s+=60){
      const asset=canyonMesaAt(s);
      assert.ok(asset);
      if(asset.offset<0) {assert.ok(asset.height>=32);cliffs++;}
      else {assert.ok(asset.height<=13);outlets++;}
      assert.ok(Math.abs(asset.offset)-asset.width/2>23,'rock must remain outside the edge');
      scenery.update('canyon',route,s,'high');body.getMatrixAt(2,a);
      scenery.update('canyon',route,s,'low');body.getMatrixAt(2,b);
      assert.deepEqual(a.elements,b.elements,'visual profile does not move or change shape with graphics quality');
      p.setFromMatrixPosition(a);
      const [x,z]=route.point(s,asset.offset);
      assert.ok(Math.abs(p.x-x)<.001&&Math.abs(p.z-z)<.001);
    }
    assert.ok(cliffs>=30&&outlets>=6);
  }finally{scenery.dispose();}
});
