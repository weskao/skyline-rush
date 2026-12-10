// Tokyo city bus (TOK-BUS-01, assets-src/tokyo-bus/build.py): the shipped GLBs carry the playable-car contract
// (roadster2's rig nodes, forward -Z, wheels on the ground) so the bus can become a player vehicle later, measure
// what assets-src/tokyo-bus/bounds.json says, and use untextured single-sided materials for the instanced traffic pool.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Raycaster, Vector3 } from 'three';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { glbJson, parseGlb } from '../scripts/assets/check-glb.mjs';

const entry = MODEL_MANIFEST['tokyo-bus'];
const bounds = JSON.parse(readFileSync(new URL('../assets-src/tokyo-bus/bounds.json', import.meta.url), 'utf8'));
const LODS = { high: entry.url, low: entry.lods[0].url };
const read = url => readFileSync(new URL(`../public/${url}`, import.meta.url));
const scenes = Object.fromEntries(await Promise.all(Object.entries(LODS).map(async ([lod, url]) => {
  const { scene } = await parseGlb(read(url));
  scene.updateMatrixWorld(true);
  return [lod, scene];
})));
const near = (actual, expected, label, tolerance = 0.02) => assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} vs ${expected}`);
/** Summed triangle area vector and signed volume of a mesh in world space (positions read per vertex: they are quantized). */
const winding = mesh => {
  const { position } = mesh.geometry.attributes, index = mesh.geometry.index, corner = [new Vector3(), new Vector3(), new Vector3()];
  const centre = new Box3().setFromObject(mesh).getCenter(new Vector3()), area = new Vector3(), normal = new Vector3();
  let volume = 0;
  for (let i = 0; i < (index ?? position).count; i += 3) {
    corner.forEach((point, k) => point.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld).sub(centre));
    normal.subVectors(corner[1], corner[0]).cross(corner[2].clone().sub(corner[0]));
    area.addScaledVector(normal, 0.5);
    volume += corner[0].dot(normal) / 6;
  }
  return { area, volume };
};
const triangles = scene => { let n = 0; scene.traverse(o => { if (o.isMesh) n += (o.geometry.index ?? o.geometry.attributes.position).count / 3; }); return n; };

test('tokyo-bus manifest entry: the player-car rig nodes, the bus parts, a low LOD and the procedural fallback', () => {
  assert.ok(entry, 'tokyo-bus entry exists');
  for (const node of MODEL_MANIFEST.roadster2.nodes) assert.ok(entry.nodes.includes(node), `rig node ${node}`);
  for (const node of ['livery', 'glass', 'roof_unit', 'headlamp', 'tail_light', 'destination_front', 'destination_rear']) assert.ok(entry.nodes.includes(node), node);
  assert.deepEqual(entry.lods, [{ quality: 'low', url: 'models/tokyo-bus/tokyo-bus-low.glb' }]);
  assert.equal(entry.fallback, 'procedural-car');
  assert.equal(entry.budgets.textureMaxPx, 0, 'no textures');
});

for (const [lod, url] of Object.entries(LODS)) {
  const scene = scenes[lod], json = glbJson(read(url));

  test(`${lod}: every manifest node and material is in the GLB, inside the budgets`, () => {
    for (const node of entry.nodes) assert.ok(scene.getObjectByName(node), `node ${node}`);
    const used = new Set();
    scene.traverse(o => { if (o.isMesh) used.add(o.material.name); });
    assert.deepEqual([...used].sort(), [...entry.materials].sort());
    assert.ok(triangles(scene) <= entry.budgets.triangles, `${triangles(scene)} triangles`);
    assert.ok(read(url).length <= entry.budgets.bytes);
  });

  test(`${lod}: the model measures what bounds.json says, forward -Z, wheels on the road`, () => {
    const box = new Box3().setFromObject(scene);
    near(box.max.y, bounds.height, 'height');
    // bounds.json is the body shell (the collision hull); the mirrors stand ahead of the nose on their arms.
    const body = new Box3().setFromObject(scene.getObjectByName('body'));
    near(body.max.z - body.min.z, bounds.length, 'body length');
    near(-body.min.z, bounds.front, 'nose from the pivot');
    near(body.max.x - body.min.x, bounds.width, 'body width');
    assert.ok(body.min.z - box.min.z <= 0.35 && box.max.z - body.max.z <= 0.05, 'nothing but the mirrors stands off the hull');
    near(box.min.y, bounds.tyreBottom, 'tyres touch the road', 0.005);
    assert.ok(new Box3().setFromObject(scene.getObjectByName('headlamp')).max.z < 0, 'headlamps face -Z');
    assert.ok(new Box3().setFromObject(scene.getObjectByName('tail_light')).min.z > 0, 'tail lights face +Z');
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

  test(`${lod}: passenger doors on the left only, orange LED destination front and rear`, () => {
    // Japan drives on the left: the kerb, and the doors, are on the vehicle's left (-X with forward -Z).
    const doors = [];
    scene.traverse(o => { if (/door/.test(o.name)) doors.push(new Box3().setFromObject(o)); });
    if (doors.length) assert.ok(doors.every(box => box.max.x < 0), 'door parts sit on the left side');
    for (const name of ['destination_front', 'destination_rear']) {
      const sign = scene.getObjectByName(name);
      const material = sign.isMesh ? sign.material : sign.children.find(child => child.isMesh).material;
      assert.equal(material.name, 'bus_led');
      const { r, g, b } = material.emissive;
      assert.ok(r > 0.9 && g > 0.2 && g < 0.6 && b < 0.1, `orange LED, got ${[r, g, b]}`);
      // Single-sided glyphs: the front display faces ahead (-Z), the rear one behind, or the text is invisible.
      assert.equal(Math.sign(winding(sign.isMesh ? sign : sign.children.find(child => child.isMesh)).area.z), name.endsWith('front') ? -1 : 1, `${name} faces outward`);
    }
    assert.equal(bounds.destination, '渋谷駅');
  });

  test(`${lod}: warm passenger windows and independent direction indicators`, () => {
    const cabin = scene.getObjectByName('cabin_windows');
    assert.ok(cabin?.material.emissive.r > cabin?.material.emissive.g && cabin?.material.emissive.g > cabin?.material.emissive.b);
    assert.ok(cabin.material.emissive.r * cabin.material.emissiveIntensity < 0.5);
    const left = scene.getObjectByName('turn_signal_l'), right = scene.getObjectByName('turn_signal_r');
    assert.ok(left?.isMesh && right?.isMesh);
    assert.ok(new Box3().setFromObject(left).max.x < 0);
    assert.ok(new Box3().setFromObject(right).min.x > 0);
  });

  test(`${lod}: the windscreen, side windows and doors look into a modeled cabin`, () => {
    const glass = scene.getObjectByName('glass');
    assert.ok(glass.material.transparent && glass.material.opacity > 0.15 && glass.material.opacity < 0.5);
    assert.ok(glass.material.color.b > glass.material.color.r && glass.material.color.r > 0.1);
    for (const name of ['cabin_seats', 'cabin_rails', 'driver_station', 'cabin_windows']) {
      const part = scene.getObjectByName(name);
      assert.ok(part?.isMesh, name);
      const box = new Box3().setFromObject(part);
      assert.ok(box.min.x > -bounds.width / 2 && box.max.x < bounds.width / 2, `${name} sits inside the glass`);
    }
    assert.ok(new Box3().setFromObject(scene.getObjectByName('driver_station')).min.x > 0, 'right-hand drive');
    for (const [point, direction] of [
      [[0, 2, -6], [0, 0, 1]], [[0.75, 2.35, 6], [0, 0, -1]],
      [[-2, 2, -2.2], [1, 0, 0]], [[-2, 0.95, -3.98], [1, 0, 0]],
    ]) {
      const ray = new Raycaster(new Vector3(...point), new Vector3(...direction), 0, 1.4);
      assert.ok(ray.intersectObject(glass).length, `glass covers ${point}`);
      assert.equal(ray.intersectObject(scene.getObjectByName('body')).length, 0, `body opens at ${point}`);
    }
  });

  test(`${lod}: the rear-facing mirror lenses have a polished finish`, () => {
    const mirrors = scene.getObjectByName('mirror_lenses');
    assert.ok(mirrors?.isMesh);
    assert.ok(mirrors.material.metalness > 0.8 && mirrors.material.roughness < 0.15);
    for (const x of [-1.43, 1.43]) {
      const ray = new Raycaster(new Vector3(x, 2.22, -4.9), new Vector3(0, 0, -1));
      const [hit] = ray.intersectObject(mirrors);
      assert.ok(hit?.normal.z > 0.8, 'rear-facing reflective surface on each stalk');
    }
  });

  test(`${lod}: a low aisle leads to the raised rear platform, with a fare reader beside the driver`, () => {
    const floor = scene.getObjectByName('cabin_floor');
    assert.ok(floor?.isMesh && floor.material.name === 'bus_trim', 'dark floor');
    for (const [z, y] of [[0, 0.46], [2.30, 0.66], [3.8, 0.86]]) {
      const down = new Raycaster(new Vector3(0, 1.5, z), new Vector3(0, -1, 0));
      near(down.intersectObject(floor)[0]?.point.y, y, `floor height at ${z} m`);
    }
    const fare = new Raycaster(new Vector3(0.27, 1.6, -4.21), new Vector3(0, -1, 0));
    assert.ok(fare.intersectObject(scene.getObjectByName('driver_station')).length, 'fare reader faces the front entry');
  });

  test(`${lod}: untextured, single-sided materials with blending confined to the glass`, () => {
    assert.equal(json.textures, undefined);
    assert.equal(json.images, undefined);
    for (const material of json.materials) {
      assert.ok(!material.doubleSided, `${material.name} is single-sided`);
      assert.equal(material.alphaMode ?? 'OPAQUE', material.name === 'bus_glass' ? 'BLEND' : 'OPAQUE', material.name);
    }
    for (const mesh of json.meshes) for (const primitive of mesh.primitives)
      assert.equal(primitive.attributes.COLOR_0, undefined, 'no vertex colours');
    // Back faces are culled, so every solid shell must face outward: positive signed volume.
    scene.traverse(o => { if (o.isMesh && !o.name.startsWith('destination')) assert.ok(winding(o).volume > 0, `${o.name} faces outward`); });
  });
}

test('the low LOD is lighter than the full model and keeps its silhouette', () => {
  assert.ok(triangles(scenes.low) < triangles(scenes.high) * 0.8, `${triangles(scenes.low)} vs ${triangles(scenes.high)}`);
  const high = new Box3().setFromObject(scenes.high), low = new Box3().setFromObject(scenes.low);
  [...high.min.toArray(), ...high.max.toArray()].forEach((value, i) => near([...low.min.toArray(), ...low.max.toArray()][i], value, `bounds[${i}]`, 0.03));
});
