import test from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Scene, Vector3 } from 'three';
import { createWorldTourScene } from '../src/world-tour-scene.js';
import { createSkyScene } from '../src/sky-scene.js';
import { trackFrame, trackPoint } from '../src/track-paths.ts';

const TOUR = ['cosmic', 'taipei', 'tokyo', 'alpine', 'coastal'];
function findPavement(mesh, id, offset) {
  const frame=trackFrame(id,0), delta=trackPoint(id,offset);
  const up=new Vector3(...frame.up), forward=new Vector3(...frame.forward), right=new Vector3(...frame.right);
  const center=new Vector3(frame.point.x-delta.x,frame.point.y-delta.y,frame.point.z-delta.z);
  return (distance,x) => new Raycaster(center.clone().addScaledVector(forward,distance)
    .addScaledVector(right,x).addScaledVector(up,5),up.clone().negate(),0,8).intersectObject(mesh,false);
}
const levels=['high','medium','low'];

for (const id of [...TOUR,'spiral']) test(id+' has finite paved coverage behind all starting-grid lanes',()=>{
  const scene=new Scene(),sky=id==='spiral',renderer=sky?createSkyScene(scene):createWorldTourScene(scene);
  const update=(distance,quality,endless)=>sky?renderer.update(distance,quality,endless):renderer.update(id,distance,quality,[],0,false,endless);
  try {
    for (const level of levels) {
      // The simulation still clamps behind-grid distance at 0. Only the road renderer owns the apron.
      assert.deepEqual(trackFrame(id,-30),trackFrame(id,0));
      update(0,level,false);scene.updateMatrixWorld(true);
      const hit=findPavement(sky?renderer.parts.road:renderer.road,id,0);
      for(const s of [-120,-72,-36,-12,-.25,.05]) for(const x of [-9,0,9])
        assert.ok(hit(s,x).length,level+' '+s+' m at lane '+x);
      update(0,level,true);scene.updateMatrixWorld(true);
      assert.equal(hit(-12,0).length,0,'Endless does not reconfigure the authored grid');
      update(204,level,false);scene.updateMatrixWorld(true);
      assert.equal(findPavement(sky?renderer.parts.road:renderer.road,id,204)(-12,0).length,0,'grid no longer draws as the stream moves away');
    }
  } finally {renderer.dispose();}
});

test('Cosmic race grid keeps native orbital structures outside the new rear deck',()=>{
  const scene=new Scene(),tour=createWorldTourScene(scene);
  try{
    const grid=trackFrame('cosmic',0), forward=new Vector3(...grid.forward), right=new Vector3(...grid.right);
    tour.update('cosmic',0,'high');
    scene.updateMatrixWorld(true);
    const propLayer=scene.getObjectByName('Distance-anchored continuous scenery');
    const props=[];propLayer.traverseVisible(node=>{if(node.isMesh)props.push(node);});
    for(const [station,lateral] of [[-50,-37],[-70,40]]){
      const point=new Vector3(0,36,0).addScaledVector(forward,station).addScaledVector(right,lateral);
      const hit=new Raycaster(point,new Vector3(0,-1,0),0,36).intersectObjects(props,false);
      assert.ok(hit.length,'native context behind the grid at '+station+' '+lateral);
      const deckPoint=new Vector3(0,36,0).addScaledVector(forward,station);
      assert.equal(new Raycaster(deckPoint,new Vector3(0,-1,0),0,35).intersectObjects(props,false).length,0);
    }
  }finally{tour.dispose();}
});
