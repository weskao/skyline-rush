import * as THREE from 'three';
import { visibleShowcaseMeshes, isOpaqueShowcaseMesh } from './showcase-framing.ts';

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
