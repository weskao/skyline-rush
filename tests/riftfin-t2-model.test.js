// Riftfin T2 (third player car): the Tripo-generated mesh on the Roadster's contract pivots, so the rig
// (src/garage-model-rig.ts) binds it on both LODs. Its wheels hang on static `<wheel>_axle` nodes over the scan's arches,
// it has exactly two rear nozzles either side of the keel (src/rear-ports.ts reads their pivots), and its four underbody
// nozzles stand on the contract lift ports, where the FLY jets leave (src/lift-ports.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Vector3 } from 'three';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { LIFT_PORTS } from '../src/lift-ports.js';
import { glbJson, parseGlb } from '../scripts/assets/check-glb.mjs';
import { fitToRoadsterSize } from '../src/car-display-size.ts';

const entry = MODEL_MANIFEST['riftfin-t2'];
const WHEELS = { wheel_fl: [-1.05, 0.46, -1.35], wheel_fr: [1.05, 0.46, -1.35], wheel_rl: [-1.05, 0.46, 1.42], wheel_rr: [1.05, 0.46, 1.42] };
// Hubs over the scan's arches (assets-src/cars/riftfin-t2/build.py WHEEL_X, TYRE_R, HUB_Z).
const HUBS = { wheel_fl: [-1.03, 0.46, -1.49], wheel_fr: [1.03, 0.46, -1.49], wheel_rl: [-1.03, 0.46, 1.62], wheel_rr: [1.03, 0.46, 1.62] };
const urls = { high: entry.url, low: entry.lods[0].url };

const read = url => readFileSync(new URL(`../public/${url}`, import.meta.url));
/** World translation of every named node (pivots are unrotated, unscaled empties up to the root). */
function pivots(url) {
  const json = glbJson(read(url));
  const parent = new Map();
  json.nodes.forEach((node, i) => { for (const child of node.children ?? []) parent.set(child, i); });
  const world = i => {
    const [x, y, z] = json.nodes[i].translation ?? [0, 0, 0];
    if (!parent.has(i)) return [x, y, z];
    const [px, py, pz] = world(parent.get(i));
    return [x + px, y + py, z + pz];
  };
  return new Map(json.nodes.map((node, i) => [node.name, world(i)]));
}
const near = (actual, expected, label) => {
  assert.ok(actual, `${label}: node exists`);
  actual.forEach((value, axis) => assert.ok(Math.abs(value - expected[axis]) < 1e-4, `${label} axis ${axis}: ${value} vs ${expected[axis]}`));
};
const shown = async url => {
  const { scene } = await parseGlb(read(url));
  fitToRoadsterSize(scene);
  scene.updateMatrixWorld(true);
  return scene;
};

test('riftfin-t2 manifest entry: the contract nodes with two rear nozzles, rig-driven paint, low LOD, procedural fallback', () => {
  assert.ok(entry, 'riftfin-t2 entry exists');
  const twoRear = MODEL_MANIFEST.roadster2.nodes.filter(name => !['nozzle_rear_03', 'nozzle_rear_04'].includes(name));
  assert.deepEqual(entry.nodes, twoRear);
  assert.ok(entry.materials.includes('riftfin_paint'), 'a `*_paint` material the Garage tints');
  assert.deepEqual(entry.lods, [{ quality: 'low', url: 'models/cars/riftfin-t2/riftfin-t2-low.glb' }]);
  assert.equal(entry.fallback, 'procedural-car');
});

for (const lod of ['high', 'low']) {
  test(`riftfin-t2 ${lod} GLB: wheel pivots, wing and lift ports on contract; hubs over the arches`, () => {
    const at = pivots(urls[lod]);
    for (const [name, position] of Object.entries(WHEELS)) {
      near(at.get(name), position, name);
      near(at.get(`${name}_axle`), HUBS[name], `${name}_axle`);
      near(at.get(`${name}_spin`), HUBS[name], `${name}_spin`);
    }
    near(at.get('wing'), [0, 1.08, 2.25], 'wing');
    LIFT_PORTS.forEach(([x, z], i) => {
      near(at.get(`thruster_0${i + 1}`), [x, 0.14, z], `thruster_0${i + 1}`);
      near(at.get(`lift_fan_0${i + 1}`), [x, 0.19, z], `lift_fan_0${i + 1}`);
    });
  });

  test(`riftfin-t2 ${lod} GLB: exactly two rear nozzles, mirrored either side of the keel, same height and diameter`, async () => {
    const at = pivots(urls[lod]);
    assert.ok(!at.has('nozzle_rear_03') && !at.has('nozzle_rear_04'), 'no third or fourth rear nozzle');
    const [l, r] = [at.get('nozzle_rear_01'), at.get('nozzle_rear_02')];
    assert.ok(l[0] < -0.2 && r[0] > 0.2, `one each side of the keel: ${l[0]}, ${r[0]}`);
    near(r, [-l[0], l[1], l[2]], 'nozzle_rear_02 mirrors nozzle_rear_01');
    const { scene } = await parseGlb(read(urls[lod]));
    scene.updateMatrixWorld(true);
    const size = name => new Box3().setFromObject(scene.getObjectByName(name)).getSize(new Vector3());
    const [a, b] = [size('nozzle_rear_01_tube'), size('nozzle_rear_02_tube')];
    assert.ok(Math.abs(a.x - b.x) < 0.005 && Math.abs(a.y - b.y) < 0.005, `same diameter: ${a.x.toFixed(3)}x${a.y.toFixed(3)} vs ${b.x.toFixed(3)}x${b.y.toFixed(3)}`);
  });

  // The fit shares one factor between roof and length so wheels stay round: a body of other proportions (this one stands
  // 6.5% taller for its length than the Roadster) matches the Roadster's width and the balance roof x length.
  test(`riftfin-t2 ${lod} GLB is shown at the Roadster's size: width and roof x length within 3% of roadster2, tyres on the ground`, async () => {
    const box = async url => new Box3().setFromObject(await shown(url));
    const roadster = await box(lod === 'low' ? MODEL_MANIFEST.roadster2.lods[0].url : MODEL_MANIFEST.roadster2.url);
    const car = await box(urls[lod]);
    const extent = b => ({ width: b.max.x - b.min.x, balance: b.max.y * (b.max.z - b.min.z), roof: b.max.y, length: b.max.z - b.min.z });
    const want = extent(roadster), got = extent(car);
    for (const key of ['width', 'balance']) {
      assert.ok(Math.abs(got[key] / want[key] - 1) < 0.03, `${key}: Riftfin ${got[key].toFixed(3)} vs Roadster ${want[key].toFixed(3)}`);
    }
    for (const key of ['roof', 'length']) {
      assert.ok(Math.abs(got[key] / want[key] - 1) < 0.08, `${key} keeps the scan's proportions within 8%: ${got[key].toFixed(3)} vs ${want[key].toFixed(3)}`);
    }
    assert.ok(car.min.y >= 0 && car.min.y < 0.05, `tyres on the ground: lowest point ${car.min.y.toFixed(3)}`);
  });

  // The scan's own maps made the canopy and wheels read as chrome and its normal map wrinkled the paint
  // (reference: assets-src/cars/riftfin-t2/matte-gray/): paint is a clean flat finish, the glass smoked, the rims satin.
  test(`riftfin-t2 ${lod} GLB: body splits into clean paint, smoked glass and trim; wheels into satin rim and tyre`, async () => {
    const { scene } = await parseGlb(read(urls[lod]));
    const materials = root => {
      const found = new Map();
      scene.getObjectByName(root).traverse(o => { if (o.isMesh) found.set(o.material.name, o.material); });
      return found;
    };
    const body = materials('body');
    assert.deepEqual([...body.keys()].sort(), ['riftfin_glass', 'riftfin_paint', 'riftfin_trim']);
    assert.equal(body.get('riftfin_paint').normalMap, null, 'no scan normal map on the paint');
    const glass = body.get('riftfin_glass');
    assert.ok(glass.metalness < 0.05 && glass.roughness < 0.15 && glass.color.getHSL({}).l < 0.05, 'dark smoked, glossy, not metal');
    const wheel = materials('wheel_fl');
    assert.deepEqual([...wheel.keys()].sort(), ['riftfin_rim', 'riftfin_tyre']);
    assert.ok(wheel.get('riftfin_rim').roughness > 0.25, 'satin rim, not chrome');
  });

  // Wrinkles show as sharp creases between neighbouring paint triangles. The unsmoothed scan had 10.8% (Low 15.2%) of
  // pairs creased past 40 degrees, the Taubin-smoothed scan 7.6% (Low 12.9%); the remeshed, ironed body (build.py iron) 1.7% (Low 4.6%).
  test(`riftfin-t2 ${lod} GLB: the painted body surface is smooth (few creased triangle pairs)`, async () => {
    const { scene } = await parseGlb(read(urls[lod]));
    let paint;
    scene.getObjectByName('body').traverse(o => { if (o.isMesh && o.material.name === 'riftfin_paint') paint = o; });
    const share = creasedShare(paint.geometry);
    assert.ok(share < CREASE_LIMIT[lod], `creased share ${share.toFixed(4)} under ${CREASE_LIMIT[lod]}`);
  });

  // Reference (matte-gray/01, 02, 04): the car is symmetric, with one fin on each shoulder. The first shipped scan had the
  // right fin only and a lumpier left flank; build.py now mirrors the scan's clean half.
  test(`riftfin-t2 ${lod} GLB: left and right are the same shape, with a fin on each rear shoulder`, async () => {
    const { scene } = await parseGlb(read(urls[lod]));
    scene.updateMatrixWorld(true);
    const { gap, fins, shoulder } = sideProfile(scene.getObjectByName('body'));
    assert.ok(gap < SIDE_GAP[lod], `largest left/right difference of the roof line or the flank: ${gap.toFixed(3)} m under ${SIDE_GAP[lod]}`);
    fins.forEach((fin, i) => assert.ok(fin - shoulder[i] > FIN_RISE, `fin ${i ? 'right' : 'left'} stands ${(fin - shoulder[i]).toFixed(3)} m over its shoulder`));
  });

  // The scan's glass was crumpled, so its reflections tore into shreds; the canopy is now cut from the ironed body.
  test(`riftfin-t2 ${lod} GLB: the canopy glass is a smooth surface, not crumpled`, async () => {
    const { scene } = await parseGlb(read(urls[lod]));
    let glass;
    scene.getObjectByName('body').traverse(o => { if (o.isMesh && o.material.name === 'riftfin_glass') glass = o; });
    scene.updateMatrixWorld(true);
    const { area, rim } = outline(glass);
    assert.ok(area > 1.5 && rim * rim / area < RAGGED, `two whole panes: ${area.toFixed(2)} m2, outline squared over area ${(rim * rim / area).toFixed(1)}`);
    const share = creasedShare(glass.geometry, GLASS_DEG);
    assert.ok(share < GLASS_CREASE[lod], `glass triangle pairs folded past ${GLASS_DEG} degrees: ${share.toFixed(4)} under ${GLASS_CREASE[lod]}`);
  });
}

const SIDE_GAP = { high: 0.01, low: 0.04 }, FIN_RISE = 0.03, RAGGED = 80, GLASS_DEG = 15, GLASS_CREASE = { high: 0.03, low: 0.12 };
/** Roof line and flank of each side in 30 cm slices along the car: the largest left/right difference, and each side's
 * fin (highest point behind the rear axle, outboard) against its shoulder ahead of the axle. */
function sideProfile(body) {
  const top = [new Map(), new Map()], wide = [new Map(), new Map()], fins = [0, 0], shoulder = [0, 0], p = new Vector3();
  body.traverse(o => {
    if (!o.isMesh) return;
    const pos = o.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      const side = p.x < 0 ? 0 : 1, x = Math.abs(p.x), slice = Math.round(p.z / 0.3);
      wide[side].set(slice, Math.max(wide[side].get(slice) ?? 0, x));
      if (x > 0.25) top[side].set(slice, Math.max(top[side].get(slice) ?? 0, p.y));
      if (x > 0.8 && p.z > 1.7) fins[side] = Math.max(fins[side], p.y);
      if (x > 0.8 && p.z > 0.4 && p.z < 1.0) shoulder[side] = Math.max(shoulder[side], p.y);
    }
  });
  let gap = 0;
  for (const maps of [top, wide]) for (const [slice, value] of maps[0]) gap = Math.max(gap, Math.abs(value - (maps[1].get(slice) ?? 0)));
  return { gap, fins, shoulder };
}

/** Area of a mesh and the length of its open outline (edges, welded by position, that belong to one triangle). */
function outline(mesh) {
  const pos = mesh.geometry.getAttribute('position'), index = mesh.geometry.index, edges = new Map();
  const key = i => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
  const v = [new Vector3(), new Vector3(), new Vector3()];
  let area = 0, rim = 0;
  for (let t = 0; t < index.count; t += 3) {
    const ids = [0, 1, 2].map(k => index.getX(t + k));
    ids.forEach((id, k) => v[k].fromBufferAttribute(pos, id).applyMatrix4(mesh.matrixWorld));
    area += v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).length() / 2;
    for (let k = 0; k < 3; k++) {
      const edge = [key(ids[k]), key(ids[(k + 1) % 3])].sort().join('|'), seen = edges.get(edge);
      edges.set(edge, { count: (seen?.count ?? 0) + 1, length: v[k].distanceTo(v[(k + 1) % 3]) });
    }
  }
  for (const { count, length } of edges.values()) if (count === 1) rim += length;
  return { area, rim };
}

const CREASE_DEG = 40, CREASE_LIMIT = { high: 0.03, low: 0.07 };
/** Share of edge-adjacent triangle pairs (vertices welded by position) whose face normals differ by more than CREASE_DEG. */
function creasedShare(geometry, degrees = CREASE_DEG) {
  const pos = geometry.getAttribute('position'), index = geometry.index;
  const key = i => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
  const edges = new Map(), normals = [];
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (let t = 0; t < index.count / 3; t++) {
    const ids = [0, 1, 2].map(k => index.getX(t * 3 + k));
    a.fromBufferAttribute(pos, ids[0]); b.fromBufferAttribute(pos, ids[1]); c.fromBufferAttribute(pos, ids[2]);
    normals.push(b.clone().sub(a).cross(c.clone().sub(a)).normalize());
    const keys = ids.map(key);
    for (let k = 0; k < 3; k++) {
      const edge = [keys[k], keys[(k + 1) % 3]].sort().join('|');
      (edges.get(edge) ?? edges.set(edge, []).get(edge)).push(t);
    }
  }
  let pairs = 0, creased = 0;
  const cos = Math.cos(degrees * Math.PI / 180);
  for (const faces of edges.values()) {
    if (faces.length !== 2) continue;
    pairs++;
    if (normals[faces[0]].dot(normals[faces[1]]) < cos) creased++;
  }
  return creased / pairs;
}
