import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { addPlayerCarTrim } from '../src/player-car-appearance.ts';
import { makeCar,CAR_STYLES } from '../src/car-model.js';
import profile from '../assets-src/cars/roadster2/lower-outlet-photo-profile.json' with { type:'json' };

const points = geometry => {
  const attr=geometry.getAttribute('position');
  return Array.from({length:attr.count},(_,i)=>[attr.getX(i),attr.getY(i),attr.getZ(i)]);
};
const meshCount = root => { let n=0;root.traverse(o=>{if(o.isMesh)n++;});return n; };
const rayAt = (mesh,x,y) => new THREE.Raycaster(
  new THREE.Vector3(x,y,4),new THREE.Vector3(0,0,-1),
).intersectObject(mesh)[0]?.point.z;

for(const suffix of ['', '-low']) test('Roadster '+(suffix?'Low':'High')+' paints one plate-free sculpt and reshapes the lower diffuser in place', async () => {
  const {scene}=await parseGlb(readFileSync(new URL('../public/models/cars/roadster2/roadster2'+suffix+'.glb',import.meta.url)));
  const a=scene.clone(true),b=scene.clone(true),count=meshCount(a);
  const paint = a.getObjectByName('tail_panels'), shell=a.getObjectByName('diffuser');
  const origPaint=paint.geometry,origShell=shell.geometry;
  const elsewhere=['body','wing_blade','nozzle_rear_01_tube','tail_light'].map(n=>a.getObjectByName(n).geometry);
  addPlayerCarTrim(a,'roadster2'); addPlayerCarTrim(b,'roadster2');
  assert.notEqual(paint.geometry,origPaint,'replace the rounded plate-shaped pad');
  assert.notEqual(shell.geometry,origShell,'replace the apron and straight shelf at runtime');
  assert.equal(shell.geometry,b.getObjectByName('diffuser').geometry,'reused across identical LOD instances');
  assert.equal(scene.getObjectByName('diffuser').geometry,origShell);
  assert.equal(scene.getObjectByName('tail_panels').geometry,origPaint);
  assert.deepEqual(['body','wing_blade','nozzle_rear_01_tube','tail_light'].map(n=>a.getObjectByName(n).geometry),elsewhere);
  assert.equal(meshCount(a),count+2,'only the existing side and roof trims add meshes');
  a.updateMatrixWorld(true);
  for(const x of [-.87,-.63,-.38,0,.38,.63,.87]){
    const hit=rayAt(paint,x,.79);
    assert.ok(hit>2.37,'continuous painted band at x='+x);
    assert.ok(Math.abs(hit-rayAt(paint,-x,.79))<.001,'mirrored paint');
  }
  // At the trailing face, the diffuser floor sits above the underbody and
  // leaves enough opening to see each recessed graphite mouth.
  for (const geometry of [origShell, shell.geometry]) {
    const trailing = points(geometry).filter(([x,,z]) => Math.abs(x) < .96 && z > 2.32);
    assert.ok(trailing.length > 0);
    assert.ok(Math.min(...trailing.map(([,y]) => y)) >= .23, 'shorter rear diffuser apron');
    assert.ok(trailing.some(([,y,z]) => y >= .258 && y <= .278 && z > 2.4), 'raised trailing floor lip');
  }
  const gate = a.getObjectByName('diffuser_gate');
  assert.ok(gate?.isMesh, 'the GLB carries a separately hinged diffuser gate');
  for (const [x,y,z] of profile.authored.centers) {
    assert.ok(z >= 2.38, 'the deeper lip puts the next jet origin further aft');
    assert.ok(rayAt(gate,x,y)>z, 'the stowed gate covers all four lower mouths');
  }
  gate.rotation.x = -1.48;
  a.updateMatrixWorld(true);
  for (const [x,y] of profile.authored.centers) {
    assert.equal(rayAt(gate,x,y),undefined,'the open gate clears the outlet axis');
  }
  const stored=points(shell.geometry);
  for(const [x,y,z] of profile.authored.centers){
    const atLip=p=>Math.abs(p[2]-z)<.00001 && Math.abs(p[0]-x)<.04 && Math.abs(p[1]-y)<.034;
    const nozzle=points(origShell).filter(atLip);
    assert.ok(nozzle.length>=8);
    assert.deepEqual(stored.filter(atLip),nozzle,'exact lip and effect root unchanged');
  }
  shell.geometry.computeBoundingBox();
  assert.ok(shell.geometry.boundingBox.min.y>.18,'no hanging straight shelf');
  const fallback=makeCar(CAR_STYLES.roadster);
  const mesh=fallback.children.find(o=>o.userData.mergedPartNames?.includes('Roadster curved rear fascia'));
  const x=points(mesh.geometry).some(v=>v[2]>2.4 && Math.abs(v[1]-.78)<.020);
  assert.ok(x,'fallback keeps the same painted rear scoop');
});
