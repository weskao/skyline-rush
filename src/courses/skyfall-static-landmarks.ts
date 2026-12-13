import * as THREE from 'three';
import { SKYFALL_COURSE, getSkyfallEdgeLength, sampleSkyfallRoad } from './skyfall-archipelago.ts';
import { skyfallFramePoint as framePoint } from './skyfall-frame-point.ts';

export function addSkyfallStaticLandmarks(group: THREE.Group, detailed: boolean, nearbyRoadHeights: (point: THREE.Vector3, reach: number) => { max: number }): void {
  const stone=new THREE.MeshStandardMaterial({color:0x9aadaf,roughness:1,flatShading:true});
  const glow=new THREE.MeshBasicMaterial({color:0xa7ecff,transparent:true,opacity:.48,depthWrite:false});
  for(const [id,ratio,radius] of [
    ['midway-one',.62,105],['midway-two',.48,84],['descent',.26,69],
  ] as const) {
    const f=sampleSkyfallRoad(id,getSkyfallEdgeLength(id)*ratio);
    const ring=new THREE.Group();ring.name='Skyfall giant stone sky ring';ring.userData.kitNode=`sky_ring_${radius}`;
    ring.position.copy(framePoint(f,145,radius+20));
    ring.position.y = Math.max(ring.position.y, nearbyRoadHeights(ring.position, radius + 9).max + radius + 24);
    ring.rotation.y=Math.atan2(f.forward[0],-f.forward[2]);
    ring.add(new THREE.Mesh(new THREE.TorusGeometry(radius,8,9,44),stone));
    const rim=new THREE.Mesh(new THREE.TorusGeometry(radius+.7,1.1,4,44),glow);
    rim.position.z=7;ring.add(rim);
    group.add(ring);
  }
  const beamMat=new THREE.MeshBasicMaterial({color:0xe3f6ff,transparent:true,opacity:.10,
    depthWrite:false,side:THREE.DoubleSide});
  // Share the template, not the transparent draw: beams still sort separately.
  const beamShape=new THREE.CylinderGeometry(11,78,460,9,1,true);
  for (let i=0;i<6;i++) {
    const f=sampleSkyfallRoad('midway-two',Math.min(getSkyfallEdgeLength('midway-two'),250+i*340));
    const beam=new THREE.Mesh(beamShape,beamMat);
    beam.name='Skyfall volumetric sky beam';
    beam.position.copy(framePoint(f,200+i%2*140,220));group.add(beam);
  }
  // Visual only: the shared CourseGraph engine will own signed gate crossing.
  const checkpointMaterial = new THREE.MeshBasicMaterial({color:0x98f0ff});
  const checkpointGeometry = new THREE.TorusGeometry(22, 1.8, 8, 32);
  for (const nodeId of SKYFALL_COURSE.checkpoints) {
    const finish = nodeId===SKYFALL_COURSE.finish;
    // The gantry already marks the signed finish. Keep the old gold ring on Low only.
    if(finish&&detailed)continue;
    const arriving = SKYFALL_COURSE.edges.find(edge => edge.to === nodeId && edge.mode === 'ground')!;
    const end = sampleSkyfallRoad(arriving.id, getSkyfallEdgeLength(arriving.id));
    const marker = new THREE.Group();
    marker.name = `Skyfall checkpoint marker ${nodeId}`;
    marker.position.set(end.point.x, end.point.y + 39, end.point.z);
    marker.rotation.y = Math.atan2(end.forward[0], -end.forward[2]);
    const ring = new THREE.Mesh(checkpointGeometry,
      finish ? new THREE.MeshBasicMaterial({color:0xffdb91}) : checkpointMaterial);
    ring.name = `Skyfall checkpoint ring ${nodeId}`;
    ring.userData.kitNode = finish ? 'finish_ring' : 'checkpoint_ring';
    marker.add(ring);
    group.add(marker);
  }
}
