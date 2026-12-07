// Tokyo taxi: playable-car contract check for both LODs (owner, 2026-12-07: the taxi will become a player car).
// Usage, from the repo root:
//   node assets-src/tokyo-taxi/check-contract.mjs                 checks the shipped GLBs against bounds.json
//   node assets-src/tokyo-taxi/check-contract.mjs --write-bounds  measures the high GLB into bounds.json
//   node assets-src/tokyo-taxi/check-contract.mjs --glb <file>    checks another GLB (RED evidence: any non-taxi car)
// Exit 1 on any failure. Car space: three.js, Y up, nose toward -Z, metres, origin at ground centre.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Box3, Vector3 } from 'three';
import { MODEL_MANIFEST } from '../../src/model-manifest.ts';
import { REAR_PORTS } from '../../src/aero-vfx.js';
import { LIFT_PORTS } from '../../src/lift-ports.js';
import { glbJson, parseGlb } from '../../scripts/assets/check-glb.mjs';

const here = new URL('./', import.meta.url);
const repo = new URL('../../', import.meta.url);
const BOUNDS = new URL('bounds.json', here);
const entry = MODEL_MANIFEST['tokyo-taxi'];
const WHEELS = { wheel_fl: [-1.05, 0.46, -1.35], wheel_fr: [1.05, 0.46, -1.35], wheel_rl: [-1.05, 0.46, 1.42], wheel_rr: [1.05, 0.46, 1.42] };
const HUB = [0.8, 0.33]; // taxi track and hub height (build/taxi_body.py HUB_X, HUB_Y); the tyre hangs on `<wheel>_axle`
const NOZZLE_OFFSET = [0, -0.34, 0.11]; // nozzle minus contract rear port: under the rear bumper (build/taxi_parts.py)
const WING = [0, 1.08, 2.25];

const near = (actual, expected, label, tol = 1e-4) => {
  assert.ok(actual, `${label}: node exists`);
  actual.forEach((v, k) => assert.ok(Math.abs(v - expected[k]) < tol, `${label} axis ${k}: ${v} vs ${expected[k]}`));
};

async function measure(buffer) {
  const { scene } = await parseGlb(buffer);
  scene.updateMatrixWorld(true);
  const box = obj => new Box3().setFromObject(obj);
  const all = box(scene), body = box(scene.getObjectByName('body')), tyre = box(scene.getObjectByName('wheel_fl_tire'));
  const byMaterial = name => {
    const b = new Box3();
    scene.traverse(o => { if (o.isMesh && [o.material].flat().some(m => m.name === name)) b.union(box(o)); });
    return b;
  };
  const r3 = v => Math.round(v * 1000) / 1000;
  return {
    scene,
    bounds: {
      units: 'metres, three.js car space: Y up, nose toward -Z, origin at ground centre',
      length: r3(all.max.z - all.min.z),
      width: r3(body.max.x - body.min.x),
      widthWithMirrors: r3(all.max.x - all.min.x),
      height: r3(all.max.y),
      wheelbase: r3(pivotAt(scene, 'wheel_rl_axle')[2] - pivotAt(scene, 'wheel_fl_axle')[2]),
      track: r3(pivotAt(scene, 'wheel_fr_axle')[0] - pivotAt(scene, 'wheel_fl_axle')[0]),
      wheelRadius: r3((tyre.max.y - tyre.min.y) / 2),
      groundClearanceY: r3(all.min.y),
      noseZ: r3(all.min.z),
      tailZ: r3(all.max.z),
      roofSignTopY: r3(byMaterial('taxi_sign').max.y),
    },
    lamps: { head: byMaterial('taxi_lamp'), tail: byMaterial('taxi_light') },
  };
}

const pivotAt = (scene, name) => scene.getObjectByName(name)?.getWorldPosition(new Vector3()).toArray();

async function check(buffer, label, expected) {
  const json = glbJson(buffer);
  const { scene, bounds, lamps } = await measure(buffer);
  const at = name => pivotAt(scene, name);
  for (const name of entry.nodes) assert.ok(scene.getObjectByName(name), `${label}: manifest node ${name}`);
  for (const [name, [x, y, z]] of Object.entries(WHEELS)) {
    const wheel = scene.getObjectByName(name);
    const axle = scene.getObjectByName(`${name}_axle`);
    const spin = scene.getObjectByName(`${name}_spin`);
    assert.ok(axle?.parent === wheel, `${label}: ${name}_axle parent`);
    assert.ok(spin?.parent === axle, `${label}: ${name}_spin parent`);
    near(axle.scale.toArray(), [1, 1, 1], `${label} ${name}_axle scale`);
    near(axle.quaternion.toArray(), [0, 0, 0, 1], `${label} ${name}_axle rotation`);
    for (const part of ['cap', 'vents']) {
      assert.ok(scene.getObjectByName(`${name}_${part}`)?.parent === spin, `${label}: ${name}_${part} parent`);
    }
    near(at(name), [x, y, z], `${label} ${name}`);
    const hub = [Math.sign(x) * HUB[0], HUB[1], z];
    near(at(`${name}_axle`), hub, `${label} ${name}_axle`);
    near(at(`${name}_spin`), hub, `${label} ${name}_spin`);
  }
  near(at('wing'), WING, `${label} wing`);
  LIFT_PORTS.forEach(([x, z], i) => near(at(`thruster_0${i + 1}`), [x, 0.3, z], `${label} thruster_0${i + 1}`));
  REAR_PORTS.forEach((port, i) => near(at(`nozzle_rear_0${i + 1}`), port.position.map((v, k) => v + NOZZLE_OFFSET[k]), `${label} nozzle_rear_0${i + 1}`));
  for (const node of json.nodes.filter(n => /^wing_tip_[lr]$/.test(n.name))) {
    assert.equal(node.mesh, undefined, `${label}: ${node.name} carries no mesh`);
    assert.equal(node.children?.length ?? 0, 0, `${label}: ${node.name} has no children`);
  }
  const body = json.nodes.find(n => n.name === 'body');
  assert.notEqual(body?.mesh, undefined, `${label}: body is a mesh`);
  const bodyMaterials = json.meshes[body.mesh].primitives.map(p => json.materials[p.material].name);
  assert.deepEqual(bodyMaterials, ['taxi_paint'], `${label}: body is one taxi_paint mesh (the rig paints it)`);
  const names = json.materials.map(m => m.name);
  assert.deepEqual([...names].sort(), [...entry.materials].sort(), `${label}: materials as the manifest lists`);
  assert.ok(names.some(n => n.endsWith('_paint')) && names.some(n => n.endsWith('_light')), `${label}: rig paint and light materials`);
  const glass = json.materials.find(m => m.name === 'taxi_glass');
  assert.equal(glass.alphaMode ?? 'OPAQUE', 'OPAQUE', `${label}: glass is opaque`);
  assert.ok(glass.pbrMetallicRoughness.baseColorFactor.slice(0, 3).every(c => c < 0.03), `${label}: glass is dark`);
  assert.ok(!json.nodes.some(n => /cabin|seat|interior|dash/i.test(n.name)), `${label}: no interior geometry`);
  assert.equal(json.images?.length ?? 0, 0, `${label}: no textures (shared flat materials)`);
  // taxi_lamp also lights the clear reverse strip in each tail cluster (build/taxi_parts.py), so only its front edge is checked.
  assert.ok(lamps.head.min.z < bounds.noseZ + 0.1 && lamps.tail.min.z > 0, `${label}: headlamps at the nose (-Z, min ${lamps.head.min.z.toFixed(3)}), red tail lights only at the tail (+Z, min ${lamps.tail.min.z.toFixed(3)})`);
  assert.ok(bounds.groundClearanceY >= 0 && bounds.groundClearanceY < 0.05, `${label}: rests on the ground (${bounds.groundClearanceY})`);
  assert.equal(bounds.roofSignTopY, bounds.height, `${label}: the roof sign is the top of the car`);
  if (expected) {
    for (const key of ['length', 'width', 'widthWithMirrors', 'height', 'wheelbase', 'track', 'wheelRadius', 'noseZ', 'tailZ']) {
      assert.ok(Math.abs(bounds[key] - expected[key]) <= 0.01, `${label}: ${key} ${bounds[key]} vs bounds.json ${expected[key]}`);
    }
  }
  return bounds;
}

const args = process.argv.slice(2);
const read = url => readFileSync(new URL(`public/${url}`, repo));
try {
  assert.ok(entry, 'tokyo-taxi manifest entry exists');
  assert.deepEqual(entry.nodes, MODEL_MANIFEST.roadster2.nodes, 'one rig binds the taxi and the player cars');
  assert.deepEqual(entry.lods, [{ quality: 'low', url: 'models/tokyo-taxi/tokyo-taxi-low.glb' }]);
  if (args[0] === '--write-bounds') {
    const { bounds } = await measure(read(entry.url));
    writeFileSync(BOUNDS, `${JSON.stringify(bounds, null, 2)}\n`);
    console.log(bounds);
  } else if (args[0] === '--glb') {
    await check(readFileSync(args[1]), args[1], null);
  } else {
    const expected = JSON.parse(readFileSync(BOUNDS, 'utf8'));
    for (const [label, url] of [['high', entry.url], ['low', entry.lods[0].url]]) console.log(label, await check(read(url), label, expected));
  }
  console.log('check-contract: PASS');
} catch (error) {
  console.error(`check-contract: FAIL ${error.message}`);
  process.exit(1);
}
