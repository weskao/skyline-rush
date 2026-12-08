// Tokyo city bus (TOK-BUS-01, assets-src/tokyo-bus/build.py): the shipped GLBs carry the playable-car contract
// (roadster2's rig nodes, forward -Z, wheels on the ground) so the bus can become a player vehicle later, measure
// what assets-src/tokyo-bus/bounds.json says, and use single-sided materials and baked KTX2 maps in the traffic pool.
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Raycaster, Vector3 } from 'three';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { glbJson, parseGlb } from '../scripts/assets/check-glb.mjs';

const entry = MODEL_MANIFEST['tokyo-bus'];
const bounds = JSON.parse(readFileSync(new URL('../assets-src/tokyo-bus/bounds.json', import.meta.url), 'utf8'));
const LODS = { high: entry.url, low: entry.lods[0].url };
const boardNames = ['destination_front', 'destination_rear', 'destination_side'];
const cabinNames = ['cabin_seats', 'cabin_wheel_tubs', 'cabin_floor', 'cabin_ceiling', 'cabin_walls',
  'cabin_poles', 'cabin_straps', 'cabin_lights', 'driver_station', 'driver_platform', 'fare_box', 'ic_reader',
  'driver_partition', 'rear_platform', 'wheelchair_area', 'stop_buttons'];
const read = url => readFileSync(new URL(`../public/${url}`, import.meta.url));
const scenes = Object.fromEntries(await Promise.all(Object.entries(LODS).map(async ([lod, url]) => {
  const { scene } = await parseGlb(read(url));
  scene.updateMatrixWorld(true);
  return [lod, scene];
})));
const near = (actual, expected, label, tolerance = 0.02) => assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} vs ${expected}`);
/** Signed volume of a mesh in world space (positions read per vertex: they are quantized). */
const signedVolume = mesh => {
  const { position } = mesh.geometry.attributes, index = mesh.geometry.index, corner = [new Vector3(), new Vector3(), new Vector3()];
  const centre = new Box3().setFromObject(mesh).getCenter(new Vector3()), normal = new Vector3();
  let volume = 0;
  for (let i = 0; i < (index ?? position).count; i += 3) {
    corner.forEach((point, k) => point.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld).sub(centre));
    normal.subVectors(corner[1], corner[0]).cross(corner[2].clone().sub(corner[0]));
    volume += corner[0].dot(normal) / 6;
  }
  return volume;
};
const triangles = scene => { let n = 0; scene.traverse(o => { if (o.isMesh) n += (o.geometry.index ?? o.geometry.attributes.position).count / 3; }); return n; };

test('tokyo-bus manifest entry: the player-car rig nodes, the bus parts, a low LOD and the procedural fallback', () => {
  assert.ok(entry, 'tokyo-bus entry exists');
  for (const node of MODEL_MANIFEST.roadster2.nodes) assert.ok(entry.nodes.includes(node), `rig node ${node}`);
  for (const node of ['livery', 'glass', 'roof_unit', 'headlamp_l', 'tail_light_l', ...boardNames]) assert.ok(entry.nodes.includes(node), node);
  assert.deepEqual(entry.lods.map(({ quality, url }) => ({ quality, url })),
    [{ quality: 'low', url: 'models/tokyo-bus/tokyo-bus-low.glb' }]);
  assert.equal(entry.fallback, 'procedural-car');
  assert.deepEqual(entry.decoders, ['meshopt', 'ktx2']);
  assert.equal(entry.budgets.textureMaxPx, 512);
});

for (const [lod, url] of Object.entries(LODS)) {
  const buffer = read(url), scene = scenes[lod], json = glbJson(buffer);
  const options = lod === 'low' ? { ...entry, ...entry.lods[0] } : entry;
  const far = lod === 'low';
  const glassNode = far ? 'glass_far' : 'glass';
  const expectedBoards = far ? boardNames.map(name => name + '_far') : boardNames;

  test(`${lod}: every manifest node and material is in the GLB, inside the budgets`, () => {
    for (const node of options.nodes) assert.ok(scene.getObjectByName(node), `node ${node}`);
    const used = new Set();
    scene.traverse(o => { if (o.isMesh) used.add(o.material.name); });
    assert.deepEqual([...used].sort(), [...options.materials].sort());
    assert.ok(triangles(scene) <= options.budgets.triangles, `${triangles(scene)} triangles`);
    assert.ok(buffer.length <= options.budgets.bytes);
    assert.equal(buffer.length, options.glb.bytes);
    assert.equal(createHash('sha256').update(buffer).digest('hex'), options.glb.sha256);
  });

  test(`${lod}: the model measures what bounds.json says, forward -Z, wheels on the road`, () => {
    const box = new Box3().setFromObject(scene);
    near(box.max.y, bounds.height, 'height');
    // bounds.json is the body shell (the collision hull); the mirrors stand ahead of the nose on their arms.
    const body = new Box3().setFromObject(scene.getObjectByName('body'));
    near(body.max.z - body.min.z, bounds.length, 'body length');
    near(-body.min.z, bounds.front, 'nose from the pivot');
    near(body.max.x - body.min.x, bounds.width, 'body width');
    assert.ok(body.min.z - box.min.z <= 0.351 && box.max.z - body.max.z <= 0.051, 'mirrors and trim stay within the hull clearance');
    near(box.min.y, bounds.tyreBottom, 'tyres touch the road', 0.005);
    assert.ok(new Box3().setFromObject(scene.getObjectByName('headlamp_l')).max.z < 0, 'headlamps face -Z');
    assert.ok(new Box3().setFromObject(scene.getObjectByName('tail_light_l')).min.z > 0, 'tail lights face +Z');
  });

  test(`${lod}: two axles ${bounds.wheelbase} m apart, each tyre ${bounds.wheelRadius} m in radius on its hub`, () => {
    const left = scene.getObjectByName('wheel_fl_axle').getWorldPosition(new Vector3());
    const right = scene.getObjectByName('wheel_fr_axle').getWorldPosition(new Vector3());
    near(right.x - left.x, bounds.track, 'axle track');
    for (const [name, z] of [['wheel_fl', bounds.frontAxleZ], ['wheel_fr', bounds.frontAxleZ], ['wheel_rl', bounds.rearAxleZ], ['wheel_rr', bounds.rearAxleZ]]) {
      const tyre = new Box3().setFromObject(scene.getObjectByName(`${name}_axle`));
      near((tyre.min.z + tyre.max.z) / 2, z, `${name} axle z`);
      near((tyre.max.y - tyre.min.y) / 2, bounds.wheelRadius, `${name} radius`);
      near(tyre.min.y, bounds.tyreBottom, `${name} contact`, 0.005);
      assert.equal(Math.sign((tyre.min.x + tyre.max.x) / 2), name.endsWith('l') ? -1 : 1, `${name} side`);
    }
    near(bounds.rearAxleZ - bounds.frontAxleZ, bounds.wheelbase, 'wheelbase', 1e-6);
  });

  test(`${lod}: left passenger doors and outward-facing front, rear and side LED boards`, () => {
    // Japan drives on the left: the kerb, and the doors, are on the vehicle's left (-X with forward -Z).
    const doors = [];
    scene.traverse(o => { if (/door/.test(o.name)) doors.push(new Box3().setFromObject(o)); });
    if (doors.length) assert.ok(doors.every(box => box.max.x < 0), 'door parts sit on the left side');
    for (const [i, name] of expectedBoards.entries()) {
      const sign = scene.getObjectByName(name);
      assert.ok(sign?.isMesh, `missing ${name}`);
      const { material } = sign;
      assert.equal(material.name, far ? 'bus_display_low' : 'bus_display');
      assert.ok(material.emissiveMap, `${name} has its baked dot-matrix map`);
      // Amber is baked into the image, so the material multiplies it by neutral white.
      assert.equal(material.emissive.getHex(), 0xffffff);
      near(material.emissiveIntensity, 1.8, `${name} emissive strength`);
      const outward = new Vector3(...[[0, 0, -1], [0, 0, 1], [-1, 0, 0]][i]);
      const centre = new Box3().setFromObject(sign).getCenter(new Vector3());
      const ray = new Raycaster(centre.clone().addScaledVector(outward, 1), outward.clone().negate());
      const [face] = ray.intersectObject(sign);
      assert.ok(face?.normal?.dot(outward) > 0.9, `${name} faces out`);
    }
    assert.equal(bounds.destination, '渋谷駅');
  });

  test(`${lod}: independent direction indicators`, () => {
    const left = scene.getObjectByName('turn_signal_l'), right = scene.getObjectByName('turn_signal_r');
    assert.ok(left && right);
    assert.ok(new Box3().setFromObject(left).max.x < 0);
    assert.ok(new Box3().setFromObject(right).min.x > 0);
  });

  test(`${lod}: the windows cover the shell openings and only LOD0 has a cabin`, () => {
    const glass = scene.getObjectByName(glassNode);
    assert.ok(glass?.isMesh, glassNode);
    assert.equal(glass.material.transparent, !far);
    near(glass.material.opacity, far ? 1 : 0.31, 'window opacity', 0.001);
    const names = json.nodes.map(node => node.name ?? '');
    for (const name of [glassNode, ...expectedBoards]) assert.ok(names.includes(name), name);
    if (far) {
      for (const name of ['glass', ...boardNames, ...cabinNames]) assert.ok(!names.includes(name), `${name} in LOD1`);
      assert.ok(!names.some(name => /^(seat_|cabin_|driver_|front_entry_)/.test(name)), 'LOD1 has no cabin meshes');
    } else {
      assert.ok(!names.some(name => name.endsWith('_far')), 'LOD0 has no far-only parts');
      for (const name of cabinNames) assert.ok(scene.getObjectByName(name), name);
      assert.deepEqual(scene.getObjectByName('cabin_seats').children.map(seat => seat.name).sort(), [
        'driver_seat', 'seat_foldup_01', 'seat_priority_01', 'seat_priority_02', 'seat_priority_03',
        'seat_rear_01', 'seat_rear_02', 'seat_rear_03', 'seat_rear_04', 'seat_rear_05', 'seat_rear_06',
        'seat_standard_01', 'seat_standard_02', 'seat_standard_03',
      ]);
      const seatPosition = name => scene.getObjectByName(name).getWorldPosition(new Vector3());
      for (const i of ['01', '02', '03']) {
        assert.ok(seatPosition(`seat_standard_${i}`).x > 0, 'standard rows right of the aisle');
        assert.ok(seatPosition(`seat_priority_${i}`).x < 0, 'priority rows left of the aisle');
      }
      const fold = seatPosition('seat_foldup_01'), bench = seatPosition('seat_rear_06');
      assert.ok(fold.x > 0 && fold.z > 0.88 && fold.z < 2.10, 'fold-up faces the middle door from across the aisle');
      assert.ok(Math.abs(bench.x) < 0.02 && bench.z > 4 && bench.y > fold.y, 'rear bench spans the raised platform');
      for (const name of ['cabin_seats', 'cabin_poles', 'driver_station']) {
        const box = new Box3().setFromObject(scene.getObjectByName(name));
        assert.ok(box.min.x > -bounds.width / 2 && box.max.x < bounds.width / 2, `${name} sits inside the glass`);
      }
      assert.ok(scene.getObjectByName('driver_seat').getWorldPosition(new Vector3()).x > 0, 'right-hand drive');
      const cabin = scene.getObjectByName('cabin_lights').material;
      assert.ok(cabin.emissive.r > cabin.emissive.g && cabin.emissive.g > cabin.emissive.b);
      assert.ok(cabin.emissive.r * cabin.emissiveIntensity < 0.5);
    }
    for (const [point, direction] of [
      [[0, 2, -6], [0, 0, 1]], [[0.75, 2.35, 6], [0, 0, -1]], [[0.8, 2.02, 6], [0, 0, -1]],
      [[-2, 2, -2.2], [1, 0, 0]], [[-2, 0.95, -3.98], [1, 0, 0]],
    ]) {
      const ray = new Raycaster(new Vector3(...point), new Vector3(...direction), 0, 1.4);
      assert.ok(ray.intersectObject(glass).length, `glass covers ${point}`);
      assert.equal(ray.intersectObject(scene.getObjectByName('body')).length, 0, `body opens at ${point}`);
    }
  });

  test(`${lod}: the rear-facing mirror lenses have a polished finish`, () => {
    const mirrors = [];
    scene.traverse(object => { if (object.isMesh && object.name.includes('mirror') && object.material.name === 'bus_mirror') mirrors.push(object); });
    assert.ok(mirrors.length);
    assert.ok(mirrors.every(mesh => mesh.material.metalness > 0.8 && mesh.material.roughness < 0.15));
    for (const x of [-1.43, 1.43]) {
      const ray = new Raycaster(new Vector3(x, 2.22, -4.9), new Vector3(0, 0, -1));
      const [hit] = ray.intersectObjects(mirrors);
      assert.ok(hit?.normal.z > 0.8, 'rear-facing reflective surface on each stalk');
    }
  });

  test(`${lod}: KTX2 has the correct atlas size and material slots`, () => {
    const binOffset = 28 + buffer.readUInt32LE(12);
    const dims = json.images?.map(image => {
      const view = json.bufferViews[image.bufferView], offset = binOffset + (view.byteOffset ?? 0);
      assert.equal(image.mimeType, 'image/ktx2');
      assert.ok(buffer.readUInt32LE(offset + 48) > 0, 'KTX2 has a data format descriptor');
      return [buffer.readUInt32LE(offset + 20), buffer.readUInt32LE(offset + 24)];
    });
    assert.deepEqual(dims?.sort(), far ? [[256, 64]] : [[128, 128], [512, 128]]);
    const textured = json.materials.flatMap(material => [
      ...material.emissiveTexture ? [`${material.name}:emissive`] : [],
      ...material.pbrMetallicRoughness?.baseColorTexture ? [`${material.name}:base`] : [],
    ]).sort();
    assert.deepEqual(textured, far ? ['bus_display_low:emissive'] : ['bus_display:emissive', 'bus_seat:base']);
  });

  test(`${lod}: single-sided materials with blending confined to glass and lenses`, () => {
    for (const material of json.materials) {
      assert.ok(!material.doubleSided, `${material.name} is single-sided`);
      assert.equal(material.alphaMode ?? 'OPAQUE', ['bus_glass', 'bus_lens'].includes(material.name) ? 'BLEND' : 'OPAQUE', material.name);
    }
    for (const mesh of json.meshes) for (const primitive of mesh.primitives)
      assert.equal(primitive.attributes.COLOR_0, undefined, 'no vertex colours');
    // Back faces are culled, so every solid shell must face outward: positive signed volume.
    scene.traverse(o => { if (o.isMesh && !expectedBoards.includes(o.name)) assert.ok(signedVolume(o) > 0, `${o.name} faces outward`); });
  });
}

test('the low LOD is lighter than the full model and keeps its silhouette', () => {
  assert.ok(triangles(scenes.low) < triangles(scenes.high) * 0.8, `${triangles(scenes.low)} vs ${triangles(scenes.high)}`);
  const high = new Box3().setFromObject(scenes.high), low = new Box3().setFromObject(scenes.low);
  [...high.min.toArray(), ...high.max.toArray()].forEach((value, i) => near([...low.min.toArray(), ...low.max.toArray()][i], value, `bounds[${i}]`, 0.03));
});

test('LOD0: the aisle steps up to the rear platform and the IC reader faces the entry', () => {
  const { high } = scenes;
  const deck = ['cabin_floor', 'rear_platform'].map(name => high.getObjectByName(name));
  for (const [z, y] of [[0, 0.444], [2.2, 0.64], [3.8, 0.84]]) {
    const down = new Raycaster(new Vector3(0, 1.5, z), new Vector3(0, -1, 0));
    const [hit] = down.intersectObjects(deck);
    assert.equal(hit?.object.material.name, 'bus_floor', 'dark floor');
    near(hit.point.y, y, `floor height at ${z} m`);
  }
  assert.ok(new Box3().setFromObject(high.getObjectByName('front_entry_step')).max.x < 0, 'passengers board on the left');
  const fare = new Raycaster(new Vector3(0.08, 1.28, -3.8), new Vector3(0, 0, -1));
  const [hit] = fare.intersectObject(high.getObjectByName('ic_reader'));
  assert.ok(hit?.normal.z > 0.8, 'reader face points toward boarding passengers');
});
