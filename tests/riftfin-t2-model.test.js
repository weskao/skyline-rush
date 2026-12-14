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
import { PAINTS } from '../src/appearance.ts';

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
/** The car's body is three meshes (paint `body`, `body_trim`, `glass_canopy`) so each door leaf can be cut from its own; this walks all three. */
const bodyOf = scene => ({ traverse: visit => ['body', 'body_trim', 'glass_canopy'].forEach(name => scene.getObjectByName(name).traverse(visit)) });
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
  test(`riftfin-t2 ${lod} GLB: baked paint matches the shared Matte Gray finish`, async () => {
    const { scene } = await parseGlb(read(urls[lod]));
    const { material } = scene.getObjectByName('body');
    const finish = PAINTS['matte-gray'];
    assert.equal(material.name, 'riftfin_paint');
    assert.equal(material.color.getHexString(), finish.paint.slice(1));
    assert.ok(Math.abs(material.metalness - finish.metalness) < 1e-6);
    assert.ok(Math.abs(material.roughness - finish.roughness) < 1e-6);
    assert.equal(material.clearcoat ?? 0, 0);
  });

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
  // (reference: assets-src/cars/riftfin-t2/matte-gray/): paint is a clean flat finish, the glass smoked. The rims are
  // polished metal by the owner's choice (2026-12-11), a flat material, not the scan's maps.
  test(`riftfin-t2 ${lod} GLB: body splits into clean paint, smoked glass and trim; wheels into gloss rim and tyre`, async () => {
    const { scene } = await parseGlb(read(urls[lod]));
    const materials = root => {
      const found = new Map();
      (root === 'body' ? bodyOf(scene) : scene.getObjectByName(root)).traverse(o => { if (o.isMesh) found.set(o.material.name, o.material); });
      return found;
    };
    const body = materials('body');
    assert.deepEqual([...body.keys()].sort(), ['riftfin_glass', 'riftfin_paint', 'riftfin_trim']);
    assert.equal(body.get('riftfin_paint').normalMap, null, 'no scan normal map on the paint');
    const glass = body.get('riftfin_glass');
    assert.ok(glass.metalness < 0.05 && glass.roughness < 0.15 && glass.color.getHSL({}).l < 0.05, 'dark smoked, glossy, not metal');
    const wheel = materials('wheel_fl');
    assert.deepEqual([...wheel.keys()].sort(), ['riftfin_rim', 'riftfin_tyre']);
    const rim = wheel.get('riftfin_rim');
    assert.ok(rim.roughness > 0.04 && rim.roughness < 0.12, 'gloss metal rim, not brushed or satin');
    assert.ok(rim.metalness >= 0.99 && rim.color.getHSL({}).l > 0.6, 'bright polished metal, not gunmetal or gray plastic');
  });

  // Reference 07: the windows have a bright bevel before the dark cut, the face ends in a raised lip past a groove, the
  // centre lock is a chamfered nut with a hex socket. Bevels and chamfers face 30-60 degrees off the axle (local X),
  // which no flat face, barrel or straight cut does, so they are what catches the reflection.
  test(`riftfin-t2 ${lod} GLB: the metal rim has bevelled windows, a lip and a chamfered centre lock`, async () => {
    const { scene } = await parseGlb(read(urls[lod]));
    let rim;
    scene.getObjectByName('wheel_fl').traverse(o => { if (o.isMesh && o.material.name === 'riftfin_rim') rim = o; });
    const { position } = rim.geometry.attributes, index = rim.geometry.index;
    const v = i => new Vector3().fromBufferAttribute(position, index ? index.getX(i) : i);
    let bevel = 0;
    for (let t = 0; t < (index ? index.count : position.count); t += 3) {
      const a = v(t), n = v(t + 1).sub(a).cross(v(t + 2).sub(a)).normalize();
      if (Math.abs(n.x) > 0.5 && Math.abs(n.x) < 0.87) bevel++;
    }
    assert.ok(bevel >= 150, `bevelled rim triangles: ${bevel}`);
  });

  // Wrinkles show as sharp creases between neighbouring paint triangles. The unsmoothed scan had 10.8% (Low 15.2%) of
  // pairs creased past 40 degrees, the Taubin-smoothed scan 7.6% (Low 12.9%); the remeshed, ironed body (build.py iron) 1.7% (Low 4.6%).
  test(`riftfin-t2 ${lod} GLB: the painted body surface is smooth (few creased triangle pairs)`, async () => {
    const { scene } = await parseGlb(read(urls[lod]));
    let paint;
    bodyOf(scene).traverse(o => { if (o.isMesh && o.material.name === 'riftfin_paint') paint = o; });
    const share = creasedShare(paint.geometry);
    assert.ok(share < CREASE_LIMIT[lod], `creased share ${share.toFixed(4)} under ${CREASE_LIMIT[lod]}`);
  });

  // Reference (matte-gray/01, 02, 04): the car is symmetric, with one fin on each shoulder. The first shipped scan had the
  // right fin only and a lumpier left flank; build.py now mirrors the scan's clean half.
  test(`riftfin-t2 ${lod} GLB: left and right are the same shape, with a fin on each rear shoulder`, async () => {
    const { scene } = await parseGlb(read(urls[lod]));
    scene.updateMatrixWorld(true);
    const { gap, fins, shoulder } = sideProfile(bodyOf(scene));
    assert.ok(gap < SIDE_GAP[lod], `largest left/right difference of the roof line or the flank: ${gap.toFixed(3)} m under ${SIDE_GAP[lod]}`);
    fins.forEach((fin, i) => assert.ok(fin - shoulder[i] > FIN_RISE, `fin ${i ? 'right' : 'left'} stands ${(fin - shoulder[i]).toFixed(3)} m over its shoulder`));
  });

  // The scan's glass was crumpled, so its reflections tore into shreds; the canopy is now cut from the ironed body.
  test(`riftfin-t2 ${lod} GLB: the canopy glass is a smooth surface, not crumpled`, async () => {
    const { scene } = await parseGlb(read(urls[lod]));
    let glass;
    bodyOf(scene).traverse(o => { if (o.isMesh && o.material.name === 'riftfin_glass') glass = o; });
    scene.updateMatrixWorld(true);
    const { area, rim } = outline(glass);
    assert.ok(area > 1.5 && rim * rim / area < RAGGED, `two whole panes: ${area.toFixed(2)} m2, outline squared over area ${(rim * rim / area).toFixed(1)}`);
    const share = creasedShare(glass.geometry, GLASS_DEG);
    assert.ok(share < GLASS_CREASE[lod], `glass triangle pairs folded past ${GLASS_DEG} degrees: ${share.toFixed(4)} under ${GLASS_CREASE[lod]}`);
  });

  // Second pass against the matte-gray references (2026-12-11). Each number was measured on the first pass's GLBs
  // (in brackets, high / low), where every case below is RED.
  test(`riftfin-t2 ${lod} GLB: reference details (slots, crease, pocket, taper, one-pane canopy, hex nut, tread)`, async () => {
    const { scene } = await parseGlb(read(urls[lod]));
    const d = details(scene);
    // 02, 06: one long, thin, level slot under each fin, from near the keel to the corner (was 0.50 m long, 1.8 cm tilted).
    assert.ok(d.tail.to - d.tail.from > 0.7 && Math.abs(d.tail.tilt) < 0.012, `tail-light slot ${(d.tail.to - d.tail.from).toFixed(2)} m long, tilt ${d.tail.tilt.toFixed(3)} m`);
    // 01: one low, thin intake slot that the keel splits (was two boxes up to y 0.40, from x 0.10).
    assert.ok(d.intake.top < 0.3 && d.intake.from < 0.08 && d.intake.to > 0.8, `intake top ${d.intake.top.toFixed(2)}, x ${d.intake.from.toFixed(2)}..${d.intake.to.toFixed(2)}`);
    // 01, 04: the bonnet's centre crease is a fold, not a swell (mean |nx| of the triangles on the centre line: 0.05 / none).
    assert.ok(d.fold > 0.15, `bonnet crease fold ${d.fold.toFixed(3)}`);
    // 03: the pocket behind the front wheel is recessed from the sill (was 0.066 / 0.058 m).
    assert.ok(d.pocket > 0.1, `flank pocket ${d.pocket.toFixed(3)} m deep`);
    // 04: the plan narrows toward the tail (half-width 15 cm before the tail end over the widest: was 0.714 / 0.711).
    assert.ok(d.taper < 0.69, `tail taper ${d.taper.toFixed(3)}`);
    // 04: one pane across the windscreen (was two, 3.5 cm either side of a paint strip), shaded as one dome: the normals
    // of neighbouring glass vertices turn under 180 degrees per metre at the 95th percentile (was 242 / 245).
    assert.ok(d.glassCentre < 0.01 && d.bend < 180, `glass reaches ${d.glassCentre.toFixed(3)} m from the centre, normals turn ${d.bend.toFixed(0)} deg/m`);
    // 07: a hex centre-lock nut stands proud of the disc face (was a recess), and the tread has grooves (was a plain lathe).
    assert.ok(d.nut.corners === 6 && d.nut.proud > 0.125, `hex nut: ${d.nut.corners} corners, ${d.nut.proud.toFixed(3)} m out from the hub`);
    assert.ok(d.tread > 0.008, `tread relief ${d.tread.toFixed(3)} m`);
  });
}

/** Detail measurements in the GLB's own metres (x right, y up, z to the tail), front-right wheel for the wheel. */
function details(scene) {
  scene.updateMatrixWorld(true);
  const hub = HUBS.wheel_fr, p = new Vector3(), n = new Vector3();
  const each = (root, material, visit) => (root === 'body' ? bodyOf(scene) : scene.getObjectByName(root)).traverse(o => {
    if (!o.isMesh || o.material.name !== material) return;
    const pos = o.geometry.getAttribute('position'), nor = o.geometry.getAttribute('normal'), index = o.geometry.index;
    const at = i => p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).clone();
    const normal = i => n.fromBufferAttribute(nor, i).transformDirection(o.matrixWorld).clone();
    for (let t = 0; t < index.count; t += 3) visit([0, 1, 2].map(k => at(index.getX(t + k))), [0, 1, 2].map(k => normal(index.getX(t + k))));
  });
  const mean = a => a.reduce((sum, v) => sum + v, 0) / (a.length || 1);
  const inWell = q => Math.min(...Object.values(HUBS).map(h => Math.hypot(q.y - h[1], q.z - h[2]))) < 0.56;
  const tail = { from: 9, to: 0, inner: [], outer: [] }, intake = { from: 9, to: 0, top: 0 };
  each('body', 'riftfin_trim', tri => tri.forEach(q => {
    const x = Math.abs(q.x);
    if (inWell(q)) return;
    if (q.z > 1.6 && q.y > 0.7 && q.y < 0.9) { tail.from = Math.min(tail.from, x); tail.to = Math.max(tail.to, x); (x < 0.4 ? tail.inner : x > 0.7 ? tail.outer : []).push(q.y); }
    if (q.z < -1.9 && q.y < 0.45) { intake.from = Math.min(intake.from, x); intake.to = Math.max(intake.to, x); intake.top = Math.max(intake.top, q.y); }
  }));
  let wide = 0, end = 0, pocket = 0, sill = 0, glassCentre = 9;
  const fold = [], bend = [];
  each('body', 'riftfin_paint', tri => {
    for (const q of tri) {
      const x = Math.abs(q.x);
      wide = Math.max(wide, x);
      if (q.z > 2.2 && q.z < 2.3) end = Math.max(end, x);
      if (Math.abs(q.z) < 0.3 && q.y > 0.47 && q.y < 0.53) pocket = Math.max(pocket, x);
      if (Math.abs(q.z) < 0.3 && q.y > 0.28 && q.y < 0.34) sill = Math.max(sill, x);
    }
    const centre = tri.filter(q => Math.abs(q.x) < 1e-3);
    if (centre.length === 2 && centre.every(q => q.z < -1.7 && q.z > -2.2 && q.y > 0.5)) {
      fold.push(Math.abs(tri[1].clone().sub(tri[0]).cross(tri[2].clone().sub(tri[0])).normalize().x));
    }
  });
  each('body', 'riftfin_glass', (tri, normals) => tri.forEach((q, k) => {
    if (q.z < -0.5) glassCentre = Math.min(glassCentre, Math.abs(q.x));
    const length = q.distanceTo(tri[(k + 1) % 3]);
    if (length > 0.02) bend.push(normals[k].angleTo(normals[(k + 1) % 3]) * 180 / Math.PI / length);
  }));
  const corners = new Set(), radii = [];
  let proud = 0;
  each('wheel_fr', 'riftfin_rim', tri => tri.forEach(q => {
    const r = Math.hypot(q.y - hub[1], q.z - hub[2]), out = q.x - hub[0];
    if (r < 0.06 && r > 0.03 && out > 0.125) { proud = Math.max(proud, out); corners.add(Math.round(Math.atan2(q.y - hub[1], q.z - hub[2]) * 3 / Math.PI + 6) % 6); }
  }));
  each('wheel_fr', 'riftfin_tyre', tri => tri.forEach(q => {
    const r = Math.hypot(q.y - hub[1], q.z - hub[2]);
    if (Math.abs(q.x - hub[0]) < 0.08 && r > 0.4) radii.push(r);
  }));
  bend.sort((a, b) => a - b);
  return {
    tail: { from: tail.from, to: tail.to, tilt: mean(tail.outer) - mean(tail.inner) }, intake, fold: mean(fold), pocket: sill - pocket, taper: end / wide,
    glassCentre, bend: bend[Math.floor(bend.length * 0.95)], nut: { corners: corners.size, proud }, tread: radii.length ? Math.max(...radii) - Math.min(...radii) : 0,
  };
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
