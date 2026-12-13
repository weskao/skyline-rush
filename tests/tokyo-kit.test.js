import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Matrix4, Vector3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { TOKYO_MODEL } from '../src/model-manifest-tokyo.ts';
import { TOKYO_RAIL, TOKYO_RAIL_LINE, TOKYO_TRAIN, isTokyoLandmarkDistrict, tokyoPlacements, tokyoRailLateral, tokyoTrainParts } from '../src/tokyo-layout.ts';
import { createTokyoScenery } from '../src/tokyo-scenery.ts';
import { tokyoTrainShift, tokyoTrainState } from '../src/tokyo-train-motion.ts';
import { createSceneryKit, propParts, sceneryPlan } from '../src/world-tour-scenery.js';
import { TUNNEL_CEILING } from '../src/game.js';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { trackFrame } from '../src/track-paths.ts';
import { createTokyoStreets } from '../src/tokyo-streets.ts';
import { tokyoUtilityCableRuns } from '../src/tokyo-utility-cables.ts';

const source = async () => (await parseGlb(readFileSync(new URL(`../public/${TOKYO_MODEL.url}`, import.meta.url)))).scene;

test('Tokyo’s optimized rail span clears the four lanes and matches the playable tunnel ceiling', async () => {
  const kit = await source();
  kit.updateMatrixWorld(true);
  const span = kit.getObjectByName('rail_span');
  let ceiling = Infinity;
  const point = new Vector3();
  span.traverse(mesh => {
    if (!mesh.isMesh) return;
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i += 1) {
      point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      if (Math.abs(point.x) < 12) ceiling = Math.min(ceiling, point.y * TOKYO_RAIL.heightScale);
    }
  });
  assert.ok(ceiling >= TUNNEL_CEILING && ceiling < TUNNEL_CEILING + .25, `lowest detail is ${ceiling} m`);
  const tower = new Box3().setFromObject(kit.getObjectByName('tower'));
  const far = new Box3().setFromObject(kit.getObjectByName('tower_far'));
  assert.ok(tower.max.distanceTo(far.max) < .08 && tower.min.distanceTo(far.min) < .08, 'tower LOD matches the street silhouette');
});

test('Tokyo keeps streamed geometry within the instance buffers on the full construction approach', async () => {
  const layer = createTokyoScenery();
  layer.attach(await source());
  layer.show(true);
  for (let distance = 2500; distance < 5000; distance += 65) {
    layer.stream(distance, 'high', 2, false);
    for (const mesh of layer.root.children.filter(item => item.isInstancedMesh)) {
      assert.ok(mesh.count <= mesh.instanceMatrix.count, `${mesh.name}/${distance} overflows its instances`);
    }
  }
  layer.detach();
  assert.equal(layer.root.visible, false);
});

test('the detailed Tokyo tower sits in the middle of the course clear of the road shoulders', async () => {
  const kit = await source();
  const layer = createTokyoScenery();
  layer.attach(kit);
  try {
    const { length } = RACE_TRACKS.tokyo;
    const { at } = layer.tower.userData.entry;
    assert.ok(at >= length * .3 && at <= length * .5);
    const { x, z } = layer.tower.position;
    const bounds = new Box3().setFromObject(kit.getObjectByName('tower'));
    const radius = Math.hypot(Math.max(-bounds.min.x, bounds.max.x), Math.max(-bounds.min.z, bounds.max.z));
    for (let station = 0; station <= length; station += 10) {
      const { point } = trackFrame('tokyo', station, true);
      assert.ok(Math.hypot(x - point.x, z - point.z) - radius >= 17, `Tower footprint overlaps the road near ${station} m`);
    }
  } finally {
    layer.detach();
  }
});

test('the tower draws its baked floodlight: only the wash lamp reads the corner colours', async () => {
  const layer = createTokyoScenery();
  layer.attach(await source());
  try {
    const lamps = new Map();
    layer.root.traverse(mesh => { if (mesh.material?.isMeshBasicMaterial) lamps.set(mesh.material.name, mesh.material); });
    const wash = lamps.get('Tower wash');
    assert.ok(wash, 'the tower has no wash lamp');
    assert.equal(wash.vertexColors, true, 'the wash ignores its baked light');
    // White times the gain: the baked colours carry the paint and the light.
    assert.ok(wash.color.r === wash.color.g && wash.color.g === wash.color.b && wash.color.r > 1);
    for (const name of ['Amber fixtures', 'Vermilion light']) assert.equal(lamps.get(name).vertexColors, false, `${name} is a plain lamp`);
  } finally {
    layer.detach();
  }
});

const streamedTriangles = layer => {
  let triangles = 0;
  layer.root.traverseVisible(mesh => {
    if (mesh.isInstancedMesh) triangles += mesh.count * mesh.geometry.index.count / 3;
  });
  return triangles;
};

test('Medium keeps the skyline within the start budget and retires the train outside the rail district', async () => {
  const layer = createTokyoScenery();
  layer.attach(await source());
  layer.show(true);
  layer.stream(0, 'medium', 0, false);
  const triangles = streamedTriangles(layer);
  assert.ok(triangles > 0 && triangles <= 9_000, `Medium start submits ${triangles} authored triangles`);
  // The train is drawn only while a pass runs (seeded race time): take the moment it crosses its old parked station.
  const SEED = 7, onDeck = (() => { for (let t = 0; ; t += 1 / 60) { const shift = tokyoTrainShift(SEED, t); if (shift >= 0 && shift < 1) return t; } })();
  layer.stream(5000, 'medium', onDeck, SEED);
  const train = layer.root.getObjectByName('commuter_car_medium');
  assert.equal(train.count, TOKYO_TRAIN.cars);
  layer.stream(9000, 'medium', onDeck, SEED);
  assert.equal(train.count, 0);
  layer.stream(5000, 'high', onDeck, SEED);
  assert.equal(layer.root.getObjectByName('commuter_car').count, TOKYO_TRAIN.cars);
  assert.equal(train.count, 0);
  layer.detach();
});

// High's streamed kit triangles as measured on 2026-12-05, after the street-density pass and the tower/house
// remodel (TODO.md). More High scenery needs device evidence (performance.md) before a ceiling moves.
const HIGH_KIT_TRIANGLES = [[0, 46_558], [5000, 73_058], [7600, 66_890]];

test('High keeps the streamed Tokyo kit within its measured triangle budget', async () => {
  const layer = createTokyoScenery();
  layer.attach(await source());
  layer.show(true);
  try {
    const over = HIGH_KIT_TRIANGLES.flatMap(([at, ceiling]) => {
      layer.stream(at, 'high', 0, false);
      const triangles = streamedTriangles(layer);
      assert.ok(triangles > 0, `High streams no kit at ${at} m`);
      return triangles > ceiling ? [`${at} m: ${triangles} > ${ceiling}`] : [];
    });
    assert.deepEqual(over, []);
  } finally {
    layer.detach();
  }
});

test('the old roadside trains stay outside the visible roadway in landmark districts at every quality', () => {
  const trains = Array.from({ length: 84 }, (_, i) => sceneryPlan('tokyo', i)).flat()
    .filter(item => item.kind === 'train' && isTokyoLandmarkDistrict(item.distance));
  assert.ok(trains.length > 0);
  for (const item of trains) assert.ok(item.offset - 19 * item.size >= 17 - 1e-9);
});

test('the Blender station street set is visible at both rail approaches outside the pavement', async () => {
  const kit = await source();
  const names = ['station_stair_canopy', 'station_kiosk', 'station_wayfinding_pylon'];
  const placements = tokyoPlacements().filter(item => names.includes(item.piece));
  for (const name of names) {
    const model = kit.getObjectByName(name);
    assert.ok(model, `the real GLB contains ${name}`);
    const modelPlacements = placements.filter(item => item.piece === name);
    assert.ok(modelPlacements.some(item => item.at < TOKYO_RAIL.from));
    assert.ok(modelPlacements.some(item => item.at > TOKYO_RAIL.to));
    const bounds = new Box3().setFromObject(model);
    assert.ok(Math.abs(bounds.min.y) < .002, `${name} sits on the pavement`);
    const radius = Math.hypot(Math.max(-bounds.min.x, bounds.max.x), Math.max(-bounds.min.z, bounds.max.z));
    for (const item of modelPlacements) assert.ok(Math.abs(item.lateral) - radius > 15, `${name} stays outside lanes and shoulders`);
  }
  const foreground = ['rail-viaduct', 'sign-stack', 'vending'];
  const oldStreet = [false, true].flatMap(low =>
    Array.from({ length: 6 }, (_, i) => sceneryPlan('tokyo', 39 + i, low)).flat())
    .filter(item => item.distance >= 4750 && item.distance <= 5400 && foreground.includes(item.kind));
  assert.ok(oldStreet.length > 0);
  for (const item of oldStreet) assert.ok(item.offset >= 36, `${item.kind} at ${item.distance} crowds the station sidewalk`);
});

test('Tokyo neighborhood uses street-facing, human-scale Blender homes and shops outside both shoulders', async () => {
  const kit = await source();
  const placements = tokyoPlacements();
  for (const name of ['house_gable', 'house_hip', 'noren_shop']) {
    const mesh = kit.getObjectByName(name);
    assert.ok(mesh, name);
    const bounds = new Box3().setFromObject(mesh);
    assert.ok(bounds.max.y > 5 && bounds.max.y < 10, name);
    const row = placements.filter(item => item.piece === name);
    assert.ok(row.some(item => item.lateral > 0) && row.some(item => item.lateral < 0));
    for (const item of row) {
      assert.ok(Math.abs(item.lateral) - bounds.max.z * (item.scale?.[2] ?? 1) > (item.branch ? 5.2 : 12));
      assert.ok(Math.abs(item.yaw + Math.sign(item.lateral) * Math.PI / 2) < .1);
    }
  }
});

test('Tokyo crossing has continuous low-rise frontage on both approaches without closing its alleys', () => {
  const frontage = new Set(['house_gable', 'house_hip', 'noren_shop']);
  const crossing = tokyoPlacements().filter(item => frontage.has(item.piece) && item.at >= 550 && item.at <= 860);
  for (const side of [-1, 1]) {
    const row = crossing.filter(item => Math.sign(item.lateral) === side);
    assert.ok(row.length >= 6, `crossing side ${side} only has ${row.length} low-rise frontages`);
    assert.ok(row.some(item => item.piece === 'noren_shop' && item.at < 712));
    assert.ok(row.some(item => item.piece === 'noren_shop' && item.at > 712));
    assert.ok(row.every(item => Math.abs(item.at - (side < 0 ? 632 : 788)) >= 12));
  }
});

test('High tier joins the crossing frontage into one street wall but leaves both alley mouths open', () => {
  const frontage = new Set(['house_gable', 'house_hip', 'noren_shop']);
  for (const [side, alley] of [[-1, 632], [1, 788]]) {
    const at = tokyoPlacements().filter(item => frontage.has(item.piece) && Math.sign(item.lateral) === side &&
      item.at >= 550 && item.at <= 860).map(item => item.at).sort((a, b) => a - b);
    for (let i = 1; i < at.length; i++) {
      const gap = at[i] - at[i - 1], mouth = at[i - 1] < alley && at[i] > alley;
      assert.ok(mouth ? gap >= 24 : gap <= 18, `crossing side ${side}: ${gap} m between ${at[i - 1]} and ${at[i]}`);
    }
  }
});

test('no tall office towers over the crossing, the homes, the tower plaza, the worksite or the stations', () => {
  const lowRise = at => (at >= 520 && at <= 950) || (at >= 1300 && at <= 3120) || (at >= 3360 && at <= 4600) ||
    (at >= TOKYO_RAIL.from - 100 && at <= TOKYO_RAIL.to + 100);
  const near = tokyoPlacements().filter(item => item.piece === 'office_tall' && !item.branch &&
    lowRise(item.at) && Math.abs(item.lateral) < 100);
  assert.deepEqual(near.map(item => [item.at, item.lateral]), []);
});

test('the residential side street reaches the main shoulder at road level', () => {
  const street = createTokyoStreets(600, 720, 'high');
  const { point, right } = trackFrame('tokyo', 632, true);
  const target = new Vector3(point.x, -.12, point.z).addScaledVector(new Vector3(...right), -17.35);
  const v = new Vector3();
  let distance = Infinity;
  for (const { geometry } of street.children) {
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      distance = Math.min(distance, v.fromBufferAttribute(positions, i).distanceTo(target));
    }
    geometry.dispose();
  }
  assert.ok(distance < .002, `closest surface at the alley entrance is ${distance} m away`);
});

test('worksite fencing and station bicycle racks stream in High outside the racing shoulders', async () => {
  const kit = await source();
  const layer = createTokyoScenery();
  layer.attach(kit);
  try {
    layer.show(true);
    for (const [name, stations, minimum] of [['work_site_fence', [4020], 7], ['station_bicycle_rack', [4812, 5344], 2]]) {
      const model = kit.getObjectByName(name);
      assert.ok(model, name);
      const bounds = new Box3().setFromObject(model);
      const radius = Math.hypot(Math.max(-bounds.min.x, bounds.max.x), Math.max(-bounds.min.z, bounds.max.z));
      const rows = tokyoPlacements().filter(item => item.piece === name);
      assert.ok(rows.length >= minimum);
      for (const item of rows) assert.ok(Math.abs(item.lateral) - radius > 15);
      for (const station of stations) {
        layer.stream(station, 'high', 0, true);
        const batch = layer.root.getObjectByName(name);
        assert.ok(batch.count > 0);
        layer.stream(station, 'medium', 0, true);
        assert.equal(batch.count, 0);
      }
    }
  } finally {
    layer.detach();
  }
});

test('the hip-roof frontage includes a pavement utility pole in the same mesh batch', async () => {
  const kit = await source();
  const frontage = kit.getObjectByName('house_hip');
  const meshes = [];
  frontage.traverse(mesh => { if (mesh.isMesh) meshes.push(mesh); });
  assert.equal(meshes.length, 1);
  kit.updateMatrixWorld(true);
  const vertices = meshes[0].geometry.attributes.position;
  const point = new Vector3();
  const crossarm = [];
  for (let i = 0; i < vertices.count; i++) {
    point.fromBufferAttribute(vertices, i).applyMatrix4(meshes[0].matrixWorld);
    if (point.y > 8.1 && point.z > 3.6) crossarm.push(point.x);
  }
  assert.ok(Math.max(...crossarm) - Math.min(...crossarm) > 1.1, 'the roadside pole has a readable crossarm above the eaves');
});

test('Tokyo walkways add curb and pavement finishes without adding ground draws', () => {
  const kit = createSceneryKit(), chunk = 14;
  const medium = kit.terrain('tokyo', chunk, false, false, 'medium');
  const high = kit.terrain('tokyo', chunk, false, false, 'high');
  const procedural = kit.terrain('tokyo', chunk, true);
  for (const street of [medium, high]) {
    assert.equal(street.children.length, procedural.children.length);
    for (const { geometry, material } of street.children) {
      assert.equal(material.vertexColors, true);
      const colors = geometry.getAttribute('color');
      assert.ok(colors && colors.count === geometry.getAttribute('position').count);
      const shades = new Set(colors.array.filter((_, i) => i % 3 === 0));
      assert.ok(shades.size >= 5, 'curb, gutter, sidewalk and setback have separate surfaces');
    }
  }
  assert.ok(high.children[0].geometry.getAttribute('position').count >
    medium.children[0].geometry.getAttribute('position').count, 'high includes fine pavement seams');
  assert.equal(procedural.children[0].material.vertexColors, false);
});

test('Tokyo street trees dress the corners and verges without blocking the tower plaza', async () => {
  const kit = await source();
  const tree = kit.getObjectByName('street_tree');
  assert.ok(tree);
  const bounds = new Box3().setFromObject(tree);
  assert.ok(Math.abs(bounds.min.y) < .002 && bounds.max.y >= 4);
  const placements = tokyoPlacements().filter(item => item.piece === 'street_tree');
  for (const [from, to] of [[600, 800], [1376, 3080], [4630, 5400], [5450, 6090], [7210, 8900], [9100, 10000]]) {
    assert.ok(placements.some(item => item.at >= from && item.at < to), `trees in district ${from}`);
  }
  for (const item of placements) {
    assert.ok(Math.abs(item.lateral) - Math.max(bounds.max.x, bounds.max.z) * item.scale[0] >= 13);
    if (item.lateral < 0 && item.at >= 3360 && item.at <= 4600) {
      const limit = item.lateral > -27 ? 2.5 : 6;
      assert.ok(bounds.max.y * item.scale[1] < limit, 'the low plaza planting keeps the tower in view');
    }
  }
});

test('only High draws the single-batch rail structure trim at the authored underpass', async () => {
  const layer = createTokyoScenery();
  layer.attach(await source());
  try {
    layer.show(true);
    const trim = layer.root.children.filter(mesh => mesh.name === 'rail_span_detail');
    assert.equal(trim.length, 1);
    for (const quality of ['high', 'medium', 'high']) {
      layer.stream(4936, quality, 1, false);
      assert.equal(trim[0].visible, quality === 'high');
      assert.equal(trim[0].count > 0, quality === 'high');
    }
  } finally {
    layer.detach();
  }
});

test('Tokyo pedestrian railings keep crossing and station openings clear', async () => {
  const kit = await source();
  const guard = kit.getObjectByName('sidewalk_guard');
  assert.ok(guard);
  const bounds = new Box3().setFromObject(guard);
  assert.ok(bounds.max.y > .85 && bounds.max.y < 1.2);
  const placements = tokyoPlacements().filter(item => item.piece === 'sidewalk_guard');
  assert.ok(placements.some(item => item.at < 696));
  assert.ok(placements.some(item => item.at > 4700));
  for (const item of placements) {
    assert.ok(Math.abs(item.lateral) - bounds.max.x > 16);
    assert.ok([696, 728, 4828, 5344].every(opening => Math.abs(item.at - opening) > bounds.max.z + 4));
  }
  const layer = createTokyoScenery();
  layer.attach(kit);
  try {
    layer.show(true);
    const batches = layer.root.children.filter(mesh => mesh.name === 'sidewalk_guard');
    assert.equal(batches.length, 1);
    for (const quality of ['high', 'medium']) {
      layer.stream(690, quality, 0, false);
      assert.equal(batches[0].count > 0, quality === 'high');
    }
  } finally {
    layer.detach();
  }
});

test('High connects residential utility poles with one static batch of sagging cables', async () => {
  const runs = tokyoUtilityCableRuns();
  assert.ok(runs.length >= 12);
  for (const run of runs) {
    assert.equal(run.length, 7);
    const [first, , , middle, , , last] = run;
    assert.ok(middle[1] < (first[1] + last[1]) / 2);
  }
  const layer = createTokyoScenery();
  layer.attach(await source());
  try {
    layer.show(true);
    const wires = layer.root.getObjectByName('Tokyo street utility wires');
    for (const [at, quality, visible] of [[712, 'high', true], [1800, 'high', true], [1800, 'medium', false],
      [4100, 'high', false], [4812, 'high', true]]) {
      layer.stream(at, quality, 0, false);
      assert.equal(wires.visible, visible);
    }
  } finally {
    layer.detach();
  }
});

test('Tokyo roadside rail keeps its obstacle envelope and vending uses human-scale Blender geometry', async () => {
  const layer = createTokyoScenery();
  layer.attach(await source());
  try {
    assert.equal(layer.roadside('train', 1, 'medium', propParts('train')), undefined);
    layer.show(true);
    for (const [kind, piece] of [['train', 'commuter_car'], ['rail-viaduct', 'street_viaduct'], ['vending', 'street_vending']]) {
      const parts = propParts(kind);
      for (const quality of ['medium', 'high']) {
        const model = layer.roadside(kind, 1, quality, parts);
        assert.ok(model, kind);
        assert.equal(model.name, 'Tokyo roadside ' + kind);
        model.updateMatrixWorld(true);
        const authoredBounds = new Box3().setFromObject(model);
        const originalBounds = parts.reduce((box, part) => box.union(part), new Box3());
        if (kind === 'vending') {
          assert.ok(Math.abs(authoredBounds.min.y) < .002);
          assert.ok(authoredBounds.max.y > 1.9 && authoredBounds.max.y < 2.2);
        } else {
          assert.ok(authoredBounds.min.distanceTo(originalBounds.min) < .01, kind);
          assert.ok(authoredBounds.max.distanceTo(originalBounds.max) < .01, kind);
        }
        assert.ok(model.getObjectByName(piece) || model.getObjectByName(piece + '_medium'), kind);
        if (kind === 'train') {
          const bed = model.getObjectByName('street_rail_bed');
          const cars = [];
          model.traverse(part => { if (part.isGroup && part.name === (quality === 'medium' ? 'commuter_car_medium' : 'commuter_car')) cars.push(part); });
          assert.ok(bed);
          assert.equal(cars.length, 2);
          const deck = new Box3().setFromObject(bed);
          for (const car of cars) {
            const carBounds = new Box3().setFromObject(car);
            assert.ok(carBounds.max.y - carBounds.min.y < 4);
            assert.ok(Math.abs(carBounds.min.y - deck.max.y) < .04);
          }
        }
      }
    }
  } finally {
    layer.detach();
  }
});

test('Tokyo street lamps reuse the authored fixture geometry and materials across road chunks', async () => {
  const layer = createTokyoScenery();
  layer.attach(await source());
  try {
    layer.show(true);
    const lamps = ['medium', 'high'].map(quality => layer.roadside('tokyo-lamp', 1, quality, []));
    assert.ok(lamps.every(lamp => lamp?.getObjectByName('street_lamp')));
    const meshes = lamps.map(lamp => {
      const parts = [];
      lamp.traverse(child => { if (child.isMesh) parts.push(child); });
      return parts;
    });
    assert.equal(meshes[0].length, 2, 'metalwork and luminous diffuser');
    meshes[0].forEach((mesh, i) => {
      assert.equal(mesh.geometry, meshes[1][i].geometry);
      assert.equal(mesh.material, meshes[1][i].material);
    });
    const box = new Box3().setFromObject(lamps[0]);
    assert.ok(Math.abs(box.min.y) < .01 && box.max.y > 6 && box.max.y < 9);
  } finally {
    layer.detach();
  }
});

test('Tokyo crossing keeps the scramble diagonals and both zebra rows in one static batch', async () => {
  const { createTokyoCrosswalk } = await import('../src/tokyo-street.ts');
  const { BoxGeometry, MeshBasicMaterial, Matrix4 } = await import('three');
  const geometry = new BoxGeometry(), material = new MeshBasicMaterial();
  const crossing = createTokyoCrosswalk(geometry, material);
  assert.ok(crossing.isInstancedMesh);
  assert.ok(crossing.count > 30);
  const stripe = new Matrix4(), directions = new Set();
  for (let i = 0; i < crossing.count; i++) {
    crossing.getMatrixAt(i, stripe);
    directions.add(Math.round(Math.atan2(stripe.elements[8], stripe.elements[10]) * 4));
  }
  assert.ok(directions.size >= 3);
  assert.ok(crossing.boundingSphere.radius < 45);
  crossing.dispose(); geometry.dispose(); material.dispose();
});

test('Tokyo street blocks vary their setbacks and rooflines across the crossing and works', () => {
  const rows = tokyoPlacements();
  for (const piece of ['crossing_podium', 'service_hall']) {
    const buildings = rows.filter(row => row.piece === piece);
    assert.ok(new Set(buildings.map(row => Math.abs(row.lateral))).size > 1, piece);
    assert.ok(new Set(buildings.map(row => row.scale?.[1])).size > 1, piece);
  }
});

test('Tokyo vending machines fit a pedestrian storefront', async () => {
  const machine = propParts('vending').reduce((box, part) => box.union(part), new Box3());
  assert.ok(machine.max.y > 1.75 && machine.max.y < 2.3, 'pedestrian-height cabinet');
  assert.ok(Math.abs(machine.min.y) < .02);
});

test('Tokyo rail ceiling has recessed longitudinal girders between its amber lamp rows', async () => {
  const kit = await source();
  const span = kit.getObjectByName('rail_span');
  span.updateWorldMatrix(true, true);
  const point = new Vector3();
  const edges = new Set();
  span.traverse(mesh => {
    if (!mesh.isMesh) return;
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      if (Math.abs(point.z) > 13.8 && point.y > 6.4 && point.y < 6.9) {
        edges.add(Math.round(point.x));
      }
    }
  });
  for (const x of [-8, -3, 3, 8]) assert.ok(edges.has(x), `missing ceiling girder at ${x} m`);
});

test('crossing shops keep their wraparound first-floor cornice at both mesh tiers', async () => {
  const kit = await source();
  kit.updateMatrixWorld(true);
  for (const name of ['crossing_podium', 'retail_corner', 'crossing_podium_medium', 'retail_corner_medium']) {
    let extent = 0;
    kit.getObjectByName(name).traverse(mesh => {
      if (!mesh.isMesh) return;
      const pos = mesh.geometry.attributes.position, point = new Vector3();
      for (let i = 0; i < pos.count; i++) {
        point.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
        if (point.y > 5 && point.y < 6) extent = Math.max(extent, Math.abs(point.x));
      }
    });
    assert.ok(extent >= 15, `${name} first-floor cornice reaches ${extent} m`);
  }
});

test('the deck train is drawn on its solid parts as it passes, on and off the deck, with the car near or far, and not between passes', async () => {
  const layer = createTokyoScenery();
  layer.attach(await source());
  layer.show(true);
  const SEED = 7, low = state => Math.min(state.head, state.tail);
  /** The first race time (0.25 s grid) a pass running `dir` has its low end at `at` or beyond, in its direction. */
  const when = (dir, at) => {
    for (let t = 0; t < 2000; t += .25) {
      const state = tokyoTrainState(SEED, t);
      if (state && Math.sign(state.speed) === dir && (dir > 0 ? low(state) >= at : low(state) <= at)) return t;
    }
    throw new Error(`no pass ${dir} at ${at}`);
  };
  const empty = (() => { for (let t = 0; ; t += .25) if (!tokyoTrainState(SEED, t)) return t; })();
  try {
    const drawn = new Matrix4(), centre = new Vector3();
    for (const [quality, name] of [['high', 'commuter_car'], ['medium', 'commuter_car_medium']]) {
      // On the deck, on the curved run-on past its far end, partly off the line, both ways; then the empty line.
      for (const [time, distance] of [[when(1, 4800), 5000], [when(1, 4960), 5000], [when(1, 5300), 5000], [when(1, 5560), 5000],
        [when(-1, 5300), 5000], [when(-1, 4900), 5000], [when(1, 4960), 4100], [when(-1, 4800), 4100], [empty, 5000]]) {
        if (quality === 'medium' && distance < 5000) continue; // Medium draws 840 m ahead: a car 850 m back sees no deck yet
        const shift = tokyoTrainShift(SEED, time), origin = Math.floor(distance / 65) * 65, ahead = quality === 'medium' ? 840 : 1200;
        const cars = Number.isNaN(shift) ? [] : tokyoTrainParts(shift).filter((_, half) => half % 2).map(part => part.from) // a car's centre is its second half's start
          .filter(at => at >= TOKYO_RAIL_LINE.from && at <= TOKYO_RAIL_LINE.to && at >= origin - 200 && at <= origin + ahead);
        layer.stream(distance, quality, time, SEED);
        const mesh = layer.root.getObjectByName(name);
        assert.equal(mesh.count, cars.length, `${quality} t=${time} car at ${distance} m`);
        if (!Number.isNaN(shift) && distance === 5000) assert.ok(cars.length > 0, `t=${time}: the pass is in view`);
        mesh.geometry.computeBoundingBox();
        for (const [index, at] of cars.entries()) {
          mesh.getMatrixAt(index, drawn);
          mesh.geometry.boundingBox.getCenter(centre).applyMatrix4(drawn);
          const { point, forward, right } = trackFrame('tokyo', at, true);
          const along = (centre.x - point.x) * forward[0] + (centre.y - point.y) * forward[1] + (centre.z - point.z) * forward[2];
          const across = (centre.x - point.x) * right[0] + (centre.y - point.y) * right[1] + (centre.z - point.z) * right[2];
          assert.ok(Math.abs(along) < 1, `${quality} car ${index} is drawn ${along.toFixed(1)} m from its solid part at t=${time}, car at ${distance} m`);
          assert.ok(Math.abs(across - tokyoRailLateral(at)) < .5, `${quality} car ${index} drawn ${across.toFixed(1)} m across, its line is at ${tokyoRailLateral(at).toFixed(1)} m`);
        }
      }
    }
  } finally {
    layer.detach();
  }
});

test('a roadside train line\'s kit spans run on away from the road past its solid envelope; the road side is the bridge\'s', async () => {
  const layer = createTokyoScenery();
  layer.attach(await source());
  layer.show(true);
  try {
    for (const kind of ['train', 'rail-viaduct']) for (const side of [-1, 1]) {
      const parts = propParts(kind), solid = parts.reduce((box, part) => box.union(part), new Box3());
      const width = solid.max.x - solid.min.x, model = layer.roadside(kind, 1, 'high', parts, [side * width, 2 * side * width]);
      model.updateMatrixWorld(true);
      const drawn = new Box3().setFromObject(model);
      const [inner, outer, solidInner, solidOuter] = side > 0 ? [drawn.min.x, drawn.max.x, solid.min.x, solid.max.x]
        : [-drawn.max.x, -drawn.min.x, -solid.max.x, -solid.min.x];
      assert.ok(Math.abs(inner - solidInner) < .01, 'the kit span\'s road end stays on the solid envelope (the bridge starts there)');
      assert.ok(outer >= solidOuter + 2 * (solidOuter - solidInner) - .01, `${kind} side ${side} line ends ${(outer - solidOuter).toFixed(1)} m past the envelope`);
      assert.ok(Math.abs(drawn.min.y - solid.min.y) < .01 && Math.abs(drawn.max.y - solid.max.y) < .01);
    }
  } finally {
    layer.detach();
  }
});
