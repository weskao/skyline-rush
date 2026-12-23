import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { createAeroVFX } from '../src/aero-vfx.js';
import { CLEARANCE } from '../src/airflow-geometry.ts';
import { CARS } from '../src/car-catalog.ts';
import { CAR_STYLES, makeCar } from '../src/car-model.js';
import { createGarageModel } from '../src/garage-model.ts';
import { MODEL_MANIFEST } from '../src/model-manifest.ts';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { solarRoofOpen } from '../src/solar-hardtop.ts';

// Owner, 2026-12-18: every car's airflow follows its own shape (CLAUDE.md "Car airflow effects"). The streams were
// fitted to each section's bounding box, so lines beside a narrow cabin or over a low fender floated up to a metre
// off the body. Each packaged car and LOD is dressed through the real Garage path, then every roof and flank stream
// is raycast against the shown meshes: it never enters the body and its typical gap stays near CLEARANCE.
const settle = async () => { for (let i = 0; i < 5; i++) await new Promise(r => setTimeout(r, 0)); };
const TYPICAL_GAP = CLEARANCE * 1.9;

async function dressedCar(id, url) {
  const { scene: original } = await parseGlb(await readFile(new URL('../public/' + url, import.meta.url)));
  const car = makeCar(CAR_STYLES.roadster), scene = new THREE.Scene();
  scene.add(car);
  const aero = createAeroVFX(scene, car);
  const cache = { async load() { return { kind: 'model', id, instance: () => original.clone(true), release() {} }; } };
  const model = createGarageModel({ id: CARS[id].model, cache, dataset: {}, compile: async () => {} });
  const host = { name: 'studio', car, keep: aero.group, scene, fitAirflow: aero.fitAirflow, showAirflow: aero.showAirflow };
  model.sync(true, 'high', host, 'garage');
  await settle();
  const instance = car.children.find(child => child.userData.garageModel === CARS[id].model);
  assert.ok(instance, `${id} dressed`);
  car.updateWorldMatrix(true, true);
  const meshes = [];
  instance.traverse(object => { if (object.isMesh && object.visible && !object.userData.followsBody) meshes.push(object); });
  return { aero, meshes, bounds: car.userData.visualBounds, car, host, model };
}

/** Gap from each roof / flank stream to the surface under or beside it, grouped per stream. */
function streamGaps({ aero, meshes, bounds, car }) {
  car.updateWorldMatrix(true, true); // a moving body part may have been posed since
  const [flow] = aero.group.children;
  const { position, flowType, flowOutward, lane } = flow.geometry.attributes;
  const ray = new THREE.Raycaster(), point = new THREE.Vector3(), from = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
  const streams = new Map();
  // One vertex per tube ring (4 radial segments + seam = 5); skip the lead-in ahead of the nose and the tail run-out.
  for (let i = 0; i < position.count; i += 5) {
    if (flowType.getX(i) !== 0) continue;
    point.fromBufferAttribute(position, i);
    if (point.z < bounds.min.z + .05 || point.z > bounds.max.z - .05) continue;
    const side = flowOutward.getX(i), roof = flowOutward.getY(i) === 1;
    if (roof) ray.set(from.set(point.x, 20, point.z), down);
    else ray.set(from.set(side * 20, point.y, point.z), new THREE.Vector3(-side, 0, 0));
    const hit = ray.intersectObjects(meshes, false)[0];
    if (!hit) continue;
    const key = `${roof ? 'roof' : side < 0 ? 'left flank' : 'right flank'} ${lane.getX(i).toFixed(3)}`;
    if (!streams.has(key)) streams.set(key, []);
    streams.get(key).push(roof ? point.y - hit.point.y : (point.x - hit.point.x) * side);
  }
  return streams;
}

// Owner, 2026-12-23: a stream reads as flowing air. Its points came straight off the measuring grid, so every line
// zigzagged from cell to cell. The limits sit between the measured fits (at most 35 / 385 degrees, 450 around the
// moving Solar roof) and the zigzag (at least 52 / 540 on every car).
const MAX_BEND = 40, MAX_TURN = 500; // degrees between two tube rings, and summed along a whole stream

/** Every roof and flank stream of the shown geometry, lead-in and run-out included, turns gently. */
function assertSmooth({ aero }, pose) {
  const { position, flowType, lane } = aero.group.children[0].geometry.attributes, streams = new Map();
  for (let i = 0; i < position.count; i += 5) {
    if (flowType.getX(i) !== 0) continue;
    // The ring's first and third vertices face each other: their middle is the centre line.
    const centre = new THREE.Vector3().fromBufferAttribute(position, i).add(new THREE.Vector3().fromBufferAttribute(position, i + 2)).multiplyScalar(.5);
    const key = lane.getX(i).toFixed(3);
    if (!streams.has(key)) streams.set(key, []);
    streams.get(key).push(centre);
  }
  assert.equal(streams.size, 11, 'five roof lanes and three flank lines a side');
  for (const [stream, points] of streams) {
    const legs = points.slice(1).map((point, i) => point.clone().sub(points[i]));
    const bends = legs.slice(1).map((leg, i) => THREE.MathUtils.radToDeg(leg.angleTo(legs[i])));
    const worst = Math.max(...bends), turn = bends.reduce((a, b) => a + b, 0);
    assert.ok(worst <= MAX_BEND && turn <= MAX_TURN, `${pose}: stream ${stream} kinks: ${worst.toFixed(0)} degrees at one ring, ${turn.toFixed(0)} in all`);
  }
}

for (const [id, car] of Object.entries(CARS)) {
  const manifest = MODEL_MANIFEST[car.model];
  for (const url of [manifest.url, ...manifest.lods.map(lod => lod.url)]) {
    test(`${id} (${url.split('/').pop()}): airflow streams follow the car's shape`, async () => {
      const streams = streamGaps(await dressedCar(id, url));
      assert.ok(streams.size >= 11, `roof and flank streams measured: ${streams.size}`);
      for (const [stream, gaps] of streams) {
        const sorted = gaps.toSorted((a, b) => a - b), median = sorted[sorted.length >> 1];
        assert.ok(sorted[0] > CLEARANCE * .5, `${stream} enters the body: gap ${sorted[0].toFixed(3)}`);
        assert.ok(median < TYPICAL_GAP, `${stream} floats off the body: median gap ${median.toFixed(3)} ≥ ${TYPICAL_GAP.toFixed(3)}`);
      }
    });
  }
}

for (const [id, car] of Object.entries(CARS)) {
  for (const { url } of [MODEL_MANIFEST[car.model], ...MODEL_MANIFEST[car.model].lods]) {
    test(`${id} (${url.split('/').pop()}): airflow streams flow without kinks`, async () => assertSmooth(await dressedCar(id, url), id));
  }
}

test('solar-vortex-gt: airflow flows without kinks at both ends of the hardtop travel and while it moves', async () => {
  solarRoofOpen.value = false;
  const dressed = await dressedCar('solar-vortex-gt', MODEL_MANIFEST[CARS['solar-vortex-gt'].model].url), { aero } = dressed;
  const shown = new Set();
  for (const pose of [0, 'sweep', 1]) {
    aero.showAirflow(pose);
    shown.add(aero.group.children[0].geometry);
    assertSmooth(dressed, `roof ${pose}`);
  }
  assert.equal(shown.size, 3, 'each pose has its own streams');
});

// Owner, 2026-12-18: the Solar hardtop is a body part that moves for good. Its rear deck lifts 0.8 m through the
// closed-roof streams mid-travel, and the stowed roof changes the shell. The streams clear every pose of the travel
// while it moves and hug whichever shell it settles on.
test('solar-vortex-gt: airflow clears the hardtop through its travel and refits when it settles', async () => {
  const median = gaps => gaps.toSorted((a, b) => a - b)[gaps.length >> 1];
  const check = (streams, pose) => {
    for (const [stream, gaps] of streams) assert.ok(Math.min(...gaps) > CLEARANCE * .5, `${pose}: ${stream} enters the body: gap ${Math.min(...gaps).toFixed(3)}`);
  };
  solarRoofOpen.value = false;
  const dressed = await dressedCar('solar-vortex-gt', MODEL_MANIFEST[CARS['solar-vortex-gt'].model].url);
  const { aero, host, model } = dressed, [flow] = aero.group.children;
  const closed = flow.geometry;
  check(streamGaps(dressed), 'closed');
  try {
    for (const [target, label] of [[true, 'opening'], [false, 'closing']]) {
      solarRoofOpen.value = target;
      model.sync(true, 'high', host, 'garage', false, 0, true);
      for (let time = .1; time <= 2.6; time += .1) {
        model.sync(true, 'high', host, 'garage', false, time, true);
        check(streamGaps(dressed), `${label} at ${time.toFixed(1)} s`);
      }
      if (target) {
        assert.notEqual(flow.geometry, closed, 'the open roof gets its own streams');
        for (const [stream, gaps] of streamGaps(dressed)) assert.ok(median(gaps) < TYPICAL_GAP, `open: ${stream} floats off the body`);
      } else assert.equal(flow.geometry, closed, 'closing restores the closed-roof streams');
    }
  } finally {
    solarRoofOpen.value = false;
  }
});
