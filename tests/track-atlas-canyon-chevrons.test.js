import { strict as assert } from 'node:assert';
import test from 'node:test';
import { Scene, Vector3 } from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import * as data from '../src/canyon-chevrons.ts';

test('Canyon chevrons face approaching cars, point with the actual bend and stay beyond the outer guardrail',()=>{
 const track=classicRoadRoute('canyon');
 const signs=data.canyonChevronPlacements(track);
 assert.ok(signs.length>=8&&signs.length<=12);
 assert.deepEqual(new Set(signs.map(s=>s.turn)),new Set([-1,1]));
 for(const s of signs){
  const [x,z]=track.point(s.metres), [rx,rz]=track.point(s.metres,1),[nextX,nextZ]=track.point(s.metres+45);
  const lateral=(s.x-x)*(rx-x)+(s.z-z)*(rz-z), turn=(nextX-x)*(rx-x)+(nextZ-z)*(rz-z);
  assert.equal(s.turn,Math.sign(turn));
  assert.equal(Math.sign(lateral),-s.turn);
  assert.ok(Math.abs(lateral)>15);
  assert.equal(s.y,track.elevation(s.metres)+.75);
  assert.ok(s.metres>=5200&&s.metres<7550);
 }
 const scene=new Scene(),layer=data.createCanyonChevrons(scene), shift=new Vector3(6,1,-7);
 try{
  layer.update(track,5400,shift);
  const [batch]=scene.children;
  assert.equal(scene.children.length,1);
  assert.equal(batch.visible,true);
  assert.equal(batch.material.transparent,false);
  assert.ok(batch.geometry.index.count / 3 < 500);
  const buffers=batch.geometry.attributes.position.array;
  layer.update(track,5480,new Vector3(3,2,-2));
  assert.equal(batch.geometry.attributes.position.array,buffers);
  assert.deepEqual(batch.position.toArray(),[3,2,-2]);
  layer.update(track,9000,shift);
  assert.equal(batch.visible,false);
 }finally{layer.dispose();}
 assert.equal(scene.children.length,0);
});
