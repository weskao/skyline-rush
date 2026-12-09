import test from 'node:test';
import assert from 'node:assert/strict';
import * as Three from 'three';
import { partitionRoadsterDoor, roadsterDoorPose, stepDoorTravel } from '../src/roadster-doors.ts';
import { CAR_STYLES, makeCar } from '../src/car-model.js';

const point=(x,y,z)=>new Three.Vector3(x,y,z);
test('the real side flank is split off on both sides without cutting the roof spine or wheel arch',()=>{
 const source=makeCar(CAR_STYLES.roadster).userData.body.geometry;
 const split=partitionRoadsterDoor(source,new Three.Matrix4());
 assert.ok(split.left.getAttribute('position').count>20);
 assert.ok(split.right.getAttribute('position').count>20);
 assert.ok(split.shell.getAttribute('normal'));
 const attr=split.right.getAttribute('position');
 for(let n=0;n<attr.count;n++){
  assert.ok(attr.getX(n)>=.579 && attr.getY(n)>=.359);
  assert.ok(attr.getZ(n)>=-.864 && attr.getZ(n)<=.944);
 }
 const [body,door]=[split.shell,split.right].map(g=>new Three.Mesh(g,new Three.MeshBasicMaterial({side:Three.DoubleSide})));
 const ray=new Three.Raycaster(point(2,.72,0),point(-1,0,0));
 assert.ok(ray.intersectObject(door).length>0,'exterior doorway panel is actual body geometry');
 assert.ok(ray.intersectObject(body).every(hit=>hit.point.x<.58),'outer fixed shell does not cover the opening');
});
test('front-mounted dihedral doors clear both sills, swing out then lift and mirror each other',()=>{
 for(const side of [-1,1]){
  const closed=roadsterDoorPose(side,0), mid=roadsterDoorPose(side,.25), open=roadsterDoorPose(side,1);
  const edge=point(side*1.13,.55,.75);
  const apply=(pose)=>edge.clone().sub(closed.position).applyQuaternion(pose.quaternion).add(pose.position);
  assert.ok(apply(closed).distanceTo(edge)<1e-8);
  assert.ok(apply(mid).x*side>edge.x*side+.04,'release clears the sill');
  assert.ok(apply(open).y>1.16,'outer edge lifts above the beltline');
  assert.ok(open.position.z<-.48,'hinge sits near the windshield/front pillar, not at the tail');
 }
 assert.equal(stepDoorTravel(.97,true,.1,false),1);
 assert.equal(stepDoorTravel(.01,false,.1,false),0);
 assert.equal(stepDoorTravel(.25,true,.01,true),1);
});

test('Garage preview owns both moving panels, and closing restores the original geometry', async()=>{
  const {createRoadsterDoorPreview}=await import('../src/roadster-doors.ts');
  const car=makeCar(CAR_STYLES.roadster),body=car.userData.body,original=body.geometry;
  const sideDetail=car.getObjectByName('Roadster side details');
  const preview=createRoadsterDoorPreview();
  try {
    preview.update(car,[body],1);
    assert.notEqual(body.geometry,original);
    assert.equal(car.getObjectByName('Roadster left dihedral door')?.parent,car);
    assert.equal(car.getObjectByName('Roadster right dihedral door')?.parent,car);
    assert.equal(sideDetail.visible,false,'closed seam is not drawn across an open doorway');
    assert.ok(car.getObjectByName('Roadster seat cushion'));
    preview.update(car,[body],0);
    assert.equal(body.geometry,original);
    assert.equal(sideDetail.visible,true);
    assert.equal(car.getObjectByName('Roadster exposed door openings'),undefined);
  } finally {preview.dispose();}
});
