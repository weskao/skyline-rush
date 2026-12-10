import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { makeCar, CAR_STYLES } from '../src/car-model.js';
import { addPlayerCarTrim } from '../src/player-car-appearance.ts';

const model = suffix => parseGlb(readFileSync(new URL('../public/models/cars/roadster2/roadster2' + suffix + '.glb', import.meta.url)));
function rayAt(root, x, y) {
  return new THREE.Raycaster(new THREE.Vector3(x,y,-4),new THREE.Vector3(0,0,1)).intersectObject(root,true)[0];
}
const coordinates = attr => Array.from({length:attr.count},(_,i) => [attr.getX(i),attr.getY(i),attr.getZ(i)]);
function rearTriangles(geometry) {
  const coords = coordinates(geometry.getAttribute('position'));
  const indices = geometry.index?.array ?? coords.map((_, i) => i);
  const result = [];
  for(let i=0;i<indices.length;i+=3) {
    const triangle = [indices[i], indices[i+1], indices[i+2]].map(index => coords[index]);
    if(triangle.every(v => v[2]>0)) result.push(triangle);
  }
  return result;
}
const parts = (root,label) => root.children.find(node => node.name===label || node.userData.mergedPartNames?.includes(label));

test('Road mode nose has one near-straight blade ending inside the cheeks and no corner intake overlays', () => {
  const car = makeCar(CAR_STYLES.roadster);
  car.updateMatrixWorld(true);
  const blade = parts(car,'Roadster front light blade');
  const bounds = new THREE.Box3().setFromObject(blade);
  assert.ok(bounds.max.x <= .80 && bounds.min.x >= -.80, 'blade must end inside the photographed painted cheeks');
  assert.ok(bounds.max.z - bounds.min.z <= .022, 'keep front straight; no wrap onto the corner');
  assert.equal(parts(car,'Roadster corner intake'),undefined);
  for (const x of [-.85,.85]) assert.equal(rayAt(car,x,.54)?.object,car.userData.body);
  assert.ok(rayAt(car,0,.48).distance < rayAt(car,0,.412).distance, 'opening sits behind the fascia face');
});

for (const suffix of ['', '-low']) test('authored '+(suffix?'Low':'High')+' gets exactly the shared Road nose without touching rear trim', async () => {
  const {scene} = await model(suffix);
  const a=scene.clone(true), b=scene.clone(true);
  const light=a.getObjectByName('headlamp'), pocket=a.getObjectByName('lamp_pockets');
  const originalLight=light.geometry, originalPocket=pocket.geometry, originalRear=rearTriangles(originalPocket);
  const count = root => { let n=0; root.traverse(o=>{if(o.isMesh) n++;}); return n; };
  const prior=count(a);
  addPlayerCarTrim(a,'roadster2'); addPlayerCarTrim(b,'roadster2');
  assert.notEqual(light.geometry,originalLight);
  assert.equal(light.geometry,b.getObjectByName('headlamp').geometry);
  assert.equal(pocket.geometry,b.getObjectByName('lamp_pockets').geometry,'two cars share transformed geometry');
  assert.equal(scene.getObjectByName('headlamp').geometry,originalLight,'cached GLB source stays immutable');
  assert.equal(scene.getObjectByName('lamp_pockets').geometry,originalPocket);
  assert.ok(originalRear.length);
  assert.deepEqual(rearTriangles(pocket.geometry),originalRear);
  const extras = []; a.traverse(o=>{if(o.isMesh&&!scene.getObjectByName(o.name)) extras.push(o);});
  assert.equal(count(a),prior+extras.length);
  assert.ok(extras.every(o=>!/front (light|fascia|intake)|headlamp/i.test(o.name)),'new trim reuses two existing draws');
  const procedural=parts(makeCar(CAR_STYLES.roadster),'Roadster front light blade');
  assert.deepEqual(coordinates(light.geometry.getAttribute('position')).sort(),coordinates(procedural.geometry.getAttribute('position')).sort());
  a.updateMatrixWorld(true);
  assert.equal(rayAt(a,0,.615)?.object,light);
  assert.equal(rayAt(a,0,.48)?.object,pocket);
  assert.equal(rayAt(a,0,.412)?.object,pocket);
  assert.ok(rayAt(a,0,.48).distance<rayAt(a,0,.412).distance);
});

test('R2 reference nose has two thin horizontal light edges with a dark separator', () => {
  const car = makeCar(CAR_STYLES.roadster);
  car.updateMatrixWorld(true);
  const blade = parts(car, 'Roadster front light blade');
  for (const x of [-.65, 0, .65]) {
    assert.ok(rayAt(car, x, .6233)?.object === blade, 'thin upper light edge');
    assert.ok(rayAt(car, x, .6205)?.object !== blade, 'dark separator is visible');
    assert.ok(rayAt(car, x, .615)?.object === blade, 'lower running light');
  }
});
