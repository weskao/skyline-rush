import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { REAR_PORTS } from '../src/aero-vfx.js';
import { addReferenceRear } from '../src/roadster-reference-fascias.js';

test('Roadster procedural lower diffuser shows four hollow recessed mouths in one draw', () => {
  const tail = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial();
  addReferenceRear(tail, { paint, light: paint }, () => {});
  const outlets = tail.getObjectByName('Roadster recessed lower jet outlets');
  assert.ok(outlets, 'recessed outlet bank replaces the old rotor mesh');
  assert.ok(!tail.getObjectByName('Roadster lower duct rotor bank'));
  const ray = new THREE.Raycaster();
  const hit = (x, y) => {
    ray.set(new THREE.Vector3(x, y, 3), new THREE.Vector3(0, 0, -1));
    return ray.intersectObject(outlets);
  };
  for (const { position: [x] } of REAR_PORTS) {
    assert.equal(hit(x, .418).length, 0, 'open throat has no front-facing hub or blades');
    const lip = hit(x + .03, .418)[0], shoulder = hit(x + .065, .418)[0];
    assert.ok(lip && shoulder, 'both the lip and the conical shoulder remain visible');
    assert.ok(lip.point.z > shoulder.point.z + .02, 'lip protrudes beyond shoulder');
    assert.ok(lip.point.z > 2.427 && lip.point.z < 2.435);
  }
  outlets.geometry.computeBoundingBox();
  assert.ok(outlets.geometry.boundingBox.max.z < 2.455, 'front lip remains behind valance');
  assert.ok(outlets.geometry.boundingBox.min.z < outlets.geometry.boundingBox.max.z - .02);
});

test('Blender Roadster rear trim does not still generate fan blades in the lower recesses', () => {
  const source = readFileSync(new URL('../assets-src/roadster2/build/roadster_parts.py', import.meta.url), 'utf8');
  const rear = source.slice(source.indexOf('def rear_parts()'), source.indexOf('def build_car('));
  assert.match(rear, /lower_outlets/);
  assert.match(source, /lower-outlet-photo-profile\.json/, 'both model paths share the exact visible hardware profile');
  assert.doesNotMatch(rear, /shrouds|blades|range\(5\)/);
  assert.match(source, /lift_fan_%02d_disc/, 'separate flight visuals retained');
});

test('both shipping GLBs publish the corrected lower trim and preserve both rear and lift controls', () => {
  for (const file of ['roadster2.glb', 'roadster2-low.glb']) {
    const bytes = readFileSync(new URL('../public/models/roadster2/' + file, import.meta.url));
    const glb = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
    const node = name => glb.nodes.find(n => n.name === name);
    for (const name of ['diffuser', 'lamp_pockets']) {
      assert.equal(node(name)?.extras?.profiledLowerOutlets, true, `${file}: corrected ${name}`);
    }
    for (let i = 1; i <= 4; i++) {
      assert.ok(node(`nozzle_rear_0${i}`));
      assert.ok(node(`lift_fan_0${i}_disc`));
    }
    assert.ok(glb.extensionsUsed.includes('KHR_texture_basisu'));
    assert.ok(glb.extensionsUsed.includes('EXT_meshopt_compression'));
  }
});
