import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Vector3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { TOKYO_MODEL } from '../src/model-manifest-tokyo.ts';
import { TOKYO_RAIL, isTokyoLandmarkDistrict, tokyoPlacements } from '../src/tokyo-layout.ts';
import { createTokyoScenery } from '../src/tokyo-scenery.ts';
import { sceneryPlan } from '../src/world-tour-scenery.js';
import { TUNNEL_CEILING } from '../src/game.js';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { trackFrame } from '../src/track-paths.ts';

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

test('Medium keeps the skyline within the start budget and retires the train outside the rail district', async () => {
  const layer = createTokyoScenery();
  layer.attach(await source());
  layer.show(true);
  layer.stream(0, 'medium', 0, false);
  let triangles = 0;
  layer.root.traverseVisible(mesh => {
    if (mesh.isInstancedMesh) triangles += mesh.count * mesh.geometry.index.count / 3;
  });
  assert.ok(triangles > 0 && triangles <= 9_000, `Medium start submits ${triangles} authored triangles`);
  layer.stream(5000, 'medium', 0, false);
  const train = layer.root.getObjectByName('commuter_car');
  assert.equal(train.count, 3);
  layer.stream(9000, 'medium', 0, false);
  assert.equal(train.count, 0);
  layer.detach();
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
  const { propParts } = await import('../src/world-tour-scenery.js');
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
