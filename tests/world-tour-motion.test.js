import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MOTION_KINDS, motionPose } from '../src/world-tour-motion.js';
import { createWorldTourScene, roadObstacles } from '../src/world-tour-scene.js';
import { RACE_TRACKS, ROAD_LIMIT } from '../src/game.js';
import { alpineTrainHead } from '../src/alpine-rack-train.ts';
import { trackFrame } from '../src/track-paths.ts';

const ids=['taipei','tokyo','alpine','coastal','cosmic'];
const moving=scene=>{const out=[];scene.traverse(o=>{if(o.name.startsWith('motion:'))out.push(o);});return out;};

test('each World Tour road has one moving background piece posed by time alone', () => {
  for(const id of ids){
    assert.ok(MOTION_KINDS[id],id);
    const a=motionPose(id,1200,10),b=motionPose(id,1200,10),c=motionPose(id,1200,14);
    assert.deepEqual(a,b);
    assert.notDeepEqual(a,c,id+' does not move');
    for(const t of [0,3,40,900]){
      const p=motionPose(id,1200,t);
      assert.ok(Number.isFinite(p.distance)&&p.distance>=0&&p.distance<=RACE_TRACKS[id].length,id+' '+t);
    }
  }
});

test('moving pieces stay outside the road and never become obstacles', () => {
  const scene=new THREE.Scene(),tour=createWorldTourScene(scene);
  for(const id of ids.filter(id=>id!=='alpine')){
    for(const t of [0,7,33]){
      tour.update(id,1213,'high',[],t);
      const [piece]=moving(scene).filter(o=>o.visible);
      assert.ok(piece,id);
      const p=motionPose(id,1213,t);
      // Conservative: the model's longest horizontal side, whichever way it faces.
      const size=new THREE.Box3().setFromObject(piece.children[0]).getSize(new THREE.Vector3());
      assert.ok(p.offset-Math.max(size.x,size.z)/2>ROAD_LIMIT+.85||p.altitude>6,`${id} offset ${p.offset}`);
    }
    assert.ok(roadObstacles(id).every(o=>!o.kind.startsWith('motion')));
  }
});

test('the finite Alpine train uses the actual rack rail, never the generic off-map train', () => {
  const scene=new THREE.Scene(),tour=createWorldTourScene(scene);
  const name='Alpine rack railway train';
  try {
    tour.update('alpine',1213,'high',[],15);
    assert.equal(scene.getObjectByName(name).visible,false);
    assert.ok(moving(scene).every(o=>!o.visible));
    tour.update('alpine',3750,'high',[],15);
    const rack=scene.getObjectByName(name),cars=rack.children[0];
    assert.ok(rack.visible && cars.isInstancedMesh);
    assert.equal(cars.count,3);
    assert.ok(moving(scene).every(o=>!o.visible));
    const matrix=new THREE.Matrix4(),v=new THREE.Vector3(),pos=cars.geometry.attributes.position;
    for(let i=0;i<cars.count;i++){
      cars.getMatrixAt(i,matrix);
      const f=trackFrame('alpine',alpineTrainHead(15,false)-i*16,true);
      const centre=new THREE.Vector3(f.point.x,f.point.y,f.point.z),right=new THREE.Vector3(...f.right);
      for(let j=0;j<pos.count;j++){
        v.fromBufferAttribute(pos,j).applyMatrix4(matrix).sub(centre);
        assert.ok(-v.dot(right)>ROAD_LIMIT+.85,'rack car mesh clear of the physical roadway');
      }
    }
    assert.ok(roadObstacles('alpine').every(o=>!o.kind.startsWith('motion')));
    tour.update('alpine',3750,'low',[],15);
    assert.equal(scene.getObjectByName(name),undefined);
    tour.update('alpine',1213,'high',[],15,false,true);
    assert.equal(scene.getObjectByName(name),undefined);
    assert.equal(moving(scene).filter(o=>o.visible&&o.name==='motion:train').length,1);
  } finally {tour.dispose();}
});

test('reduced motion freezes the pieces, Low hides them and nothing is allocated per frame', () => {
  const scene=new THREE.Scene(),tour=createWorldTourScene(scene);
  tour.update('tokyo',1213,'high',[],5,true);
  const [piece]=moving(scene).filter(o=>o.visible);
  const frozen=piece.position.clone();
  tour.update('tokyo',1213,'high',[],25,true);
  assert.ok(piece.position.equals(frozen),'reduced motion still moves the train');
  tour.update('tokyo',1213,'high',[],25,false);
  assert.ok(!piece.position.equals(frozen),'normal motion should move the train');
  for(const id of ids)tour.update(id,1213,'high',[],1);
  const count=moving(scene).length;
  assert.equal(count,new Set(Object.values(MOTION_KINDS)).size,'one piece per kind');
  for(let t=0;t<200;t++)tour.update(ids[t%5],1213,'high',[],t*.016);
  assert.equal(moving(scene).length,count,'pieces are reused, not rebuilt');
  tour.update('tokyo',1213,'low',[],25);
  assert.ok(moving(scene).every(o=>!o.visible),'Low sheds the moving decoration');
});
