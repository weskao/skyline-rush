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
    const seats = car.getObjectByName('Roadster exposed door openings').children
      .filter(part => /seat|headrest/.test(part.name));
    assert.equal(seats.length, 6);
    for (const seat of seats) {
      const {min, max} = new Three.Box3().setFromObject(seat);
      assert.ok(min.x > -.58 && max.x < .58, `${seat.name} must stay inside the lower door cut`);
    }
    preview.update(car,[body],0);
    assert.equal(body.geometry,original);
    assert.equal(sideDetail.visible,true);
    assert.equal(car.getObjectByName('Roadster exposed door openings'),undefined);
  } finally {preview.dispose();}
});

test('the upper shutline marks the exact door cut: two side glass leaves and a fixed centre spine', async()=>{
 const {makeRoadsterUpperShutLine}=await import('../src/roadster-upper-shutline.ts');
 const car=makeCar(CAR_STYLES.roadster), glass=car.children.find(m=>m.geometry===CAR_STYLES.roadster.cabin);
 const {shell,left,right}=partitionRoadsterDoor(glass.geometry,new Three.Matrix4(),true);
 const line=makeRoadsterUpperShutLine(glass);
 assert.ok(line?.getAttribute('position').count>15);
 const hits=(geometry,x,y,z)=>new Three.Raycaster(point(x,y,z),point(0,-1,0)).intersectObject(new Three.Mesh(geometry,new Three.MeshBasicMaterial({side:Three.DoubleSide})));
 assert.ok(hits(shell,0,3,0).length,'the centre canopy does not lift');
 assert.ok(hits(right,.65,3,0).length&&hits(left,-.65,3,0).length,'the roof-side glazing moves with both leaves');
 const attr=line.getAttribute('position');
 for(let i=0;i<attr.count;i++){
  const x=Math.abs(attr.getX(i)), y=attr.getY(i)-.0038, z=attr.getZ(i);
  assert.ok(Math.min(Math.abs(x-.44),Math.abs(z+.86-.53*(y-.36)),Math.abs(.94-z-.15*(y-.36)))<.007,'closed accent must trace the released panel boundary');
 }
});

for(const suffix of ['','-low'])test(`authored ${suffix?'Low':'High'} keeps the fixed roof and reconnects its door border`,async()=>{
 const {readFile}=await import('node:fs/promises');
 const {parseGlb}=await import('../scripts/assets/check-glb.mjs');
 const {createRoadsterDoorPreview}=await import('../src/roadster-doors.ts');
 const {createRoadsterRoofFrame}=await import('../src/roadster-roof-frame.ts');
 const {createRoadsterSideDetails}=await import('../src/roadster-side-details.ts');
 const glb=await readFile(new URL(`../public/models/cars/roadster2/roadster2${suffix}.glb`,import.meta.url));
 const {scene}=await parseGlb(glb);
 const glass=scene.getObjectByName('glass_canopy'), body=scene.getObjectByName('body');
 const root=glass.parent;
 assert.equal(body.parent,root);
 const frame=createRoadsterRoofFrame(glass,body.material);
 const detail=createRoadsterSideDetails(body,false,glass);
 root.add(frame,detail);
 const preview=createRoadsterDoorPreview(),orig=[body,glass,frame].map(m=>m.geometry);
 try{
  preview.update(root,[body,glass,frame],1);
  const open=root.getObjectByName('Roadster right dihedral door');
  assert.equal(open.children.length,3);
  assert.ok(open.children.every(m=>m.geometry.attributes.position.count>9));
  assert.ok(frame.geometry.attributes.position.count>25,'the front A-pillar and fixed frame stay on the car');
  assert.ok(glass.geometry.attributes.position.count>25,'central glass does not disappear');
  assert.equal(detail.visible,false);
  preview.update(root,[],0);
  assert.deepEqual([body,glass,frame].map(m=>m.geometry),orig);
  assert.equal(detail.visible,true);
 }finally{preview.dispose();}
});

test('door preview advances in elapsed seconds at low frame rates without jumping on mount',async()=>{
 const {createDoorTravelClock}=await import('../src/roadster-doors.ts');
 const motion=createDoorTravelClock();
 assert.equal(motion.update(true,42,false),0,'the first displayed frame after a slow model warmup starts closed');
 assert.ok(motion.update(true,42.25,false)>.25);
 assert.ok(motion.update(true,42.65,false)>.7,'elapsed time is not limited to the 50 ms orbit frame step');
 assert.equal(motion.update(true,42.95,false),1);
 assert.equal(motion.update(false,43.08,false),1,'reverse from the displayed position');
 assert.ok(motion.update(false,43.4,false)<.6);
 assert.equal(motion.update(false,43.8,false),0);
 assert.equal(motion.update(true,44,true),1,'reduce motion still moves instantly');
 motion.reset();
 assert.equal(motion.update(true,52,false),0);
});
