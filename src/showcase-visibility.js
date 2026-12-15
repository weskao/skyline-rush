import * as THREE from 'three';
import { visibleShowcaseMeshes, isOpaqueShowcaseMesh, chooseShowroomClearance } from './showcase-framing.ts';

export function createShowroomClearShare(showcaseOccluders, showcaseProbe, camera, player) {
  const showcaseRay = new THREE.Raycaster();
  const carSightPoints = [
    new THREE.Vector3(0,1.55,0),
    new THREE.Vector3(-.85,1.05,1.25),
    new THREE.Vector3(.85,1.05,1.25),
    new THREE.Vector3(-.85,1.05,-1.25),
    new THREE.Vector3(.85,1.05,-1.25),
  ];
  const sightTarget = new THREE.Vector3();
  const sightDirection = new THREE.Vector3();
  const projectedSight = new THREE.Vector3();
  function showroomClearShare(eye, look, projection = null) {
    if(!showcaseOccluders?.visible) return 1;
    const probe=projection||showcaseProbe;
    if(!projection) {
      probe.aspect=camera.aspect;
      probe.position.copy(eye);
      probe.lookAt(look);
      probe.updateProjectionMatrix();
    }
    probe.updateMatrixWorld(true);
    showcaseOccluders.updateMatrixWorld(true);
    player.updateMatrixWorld(true);
    const visibleMeshes = visibleShowcaseMeshes(showcaseOccluders);
    let clear=0;
    for(const local of carSightPoints) {
      sightTarget.copy(local).applyMatrix4(player.matrixWorld);
      projectedSight.copy(sightTarget).project(probe);
      if(Math.abs(projectedSight.x)>.93 || Math.abs(projectedSight.y)>.93 ||
        projectedSight.z<=-1 || projectedSight.z>=1)continue;
      sightDirection.copy(sightTarget).sub(eye);
      const length=sightDirection.length();
      // Don't mistake the road just below the wheels for car occlusion.
      if(length<.5)continue;
      showcaseRay.set(eye,sightDirection.multiplyScalar(1/length));
      showcaseRay.far=length-.4;
      const obscured = showcaseRay.intersectObjects(visibleMeshes, false).some(hit => isOpaqueShowcaseMesh(hit.object));
      if(!obscured)clear++;
    }
    return clear/carSightPoints.length;
  }
  return showroomClearShare;
}

/** Fit a moved showroom camera against authored landmarks without changing its look target. */
export function createShowcaseOcclusionFit({ showcaseOccluders, trackFrame, camera, player, desiredCamera, lookTarget, showroomClearShare, spin }) {
  let clearanceKey = '', clearancePlan = [0,0,0];
  function avoidShowcaseObstruction(distance, trackId, visual, garageHomePreview, garageMode) {
    if(!showcaseOccluders?.visible)return;
    const frame=trackFrame(trackId,distance);
    const right=new THREE.Vector3(...frame.right);
    const forward=new THREE.Vector3(...frame.forward);
    // Offsets follow the chosen angle: "back" means away from the car, not along the road.
    if(visual.view!=='drive') right.crossVectors(forward.copy(player.position).sub(desiredCamera).setY(0).normalize(),camera.up);
    const offset=([side,up,back])=>right.clone().multiplyScalar(side).addScaledVector(forward,-back).add(new THREE.Vector3(0,up,0));
    // One decision per mode; orbit judges each move around its whole circle and re-aims it as it turns.
    const key=[trackId,visual.view,visual.airflow,visual.quality,camera.aspect.toFixed(3),garageHomePreview,garageMode].join(':');
    if(key!==clearanceKey) {
      clearanceKey=key;
      // Include road-relative bearings every 15° (and their midpoints) instead of eight samples tied to boot time.
      const delta=desiredCamera.clone().sub(player.position);
      const bearing=Math.atan2(delta.dot(new THREE.Vector3(...frame.right)),-delta.dot(new THREE.Vector3(...frame.forward)));
      const turns=visual.view==='orbit'?Array.from({length:48},(_,i)=>i*Math.PI/24-bearing):[0];
      const share=eye=>Math.min(...turns.map(a=>showroomClearShare(spin(eye,a),spin(lookTarget,a))));
      clearancePlan=chooseShowroomClearance(plan=>share(desiredCamera.clone().add(offset(plan))),share(desiredCamera),turns.length>1);
    }
    desiredCamera.add(offset(clearancePlan));
  }
  return avoidShowcaseObstruction;
}
