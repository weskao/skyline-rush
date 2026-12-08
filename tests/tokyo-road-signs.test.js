import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { Box3, Mesh, MeshBasicMaterial, Object3D, Raycaster, Vector3 } from 'three';
import { createClashIndex, footprintBoxes, placedSlabs } from '../src/tokyo-clash.ts';
import { tokyoLayout } from '../src/tokyo-clearance.ts';
import { TOKYO_CROSSING, TOKYO_RAIL, TOKYO_SIDE_STREETS } from '../src/tokyo-layout.ts';
import { createTokyoPlacer } from '../src/tokyo-placement.ts';
import { tokyoRoadSignModel } from '../src/tokyo-road-sign-model.ts';
import { blocksTokyoShortcut } from '../src/tokyo-shortcuts.ts';
import { tokyoResidentialPoles } from '../src/tokyo-residential-poles.ts';
import { TOKYO_INFRA_FLAT, tokyoInfraSlabs, tokyoStreetInfraPlan } from '../src/tokyo-street-infra-plan.ts';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { trackFrame } from '../src/track-paths.ts';
import { landmarkSafePlan } from '../src/world-tour-scene.js';
import { detailSetPlan, SCENERY_CHUNK_METRES, tokyoPropSlabs } from '../src/world-tour-scenery.js';

const runtime = new URL('../src/tokyo-road-signs.ts', import.meta.url);
const atlas = new URL('../public/materials/tokyo-road-signs/faces.webp', import.meta.url);

test('Tokyo renders a shared original sign atlas with a bounded roadside window and owned geometry', async () => {
  assert.ok(existsSync(atlas), 'Tokyo has no game-ready road sign face atlas');
  const bytes = readFileSync(atlas);
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
  assert.ok(bytes.length < 100_000, 'one small atlas serves all signs');
  assert.ok(existsSync(runtime), 'Tokyo has no roadside sign renderer');
  const { createTokyoRoadSigns } = await import(runtime);
  const signs = createTokyoRoadSigns();
  signs.update(650, 'low');
  const batches = signs.root.children;
  assert.equal(batches.length, 1, 'all faces and mounts fit one draw');
  const { geometry } = batches[0];
  const crossingWindow = { ...geometry.drawRange };
  assert.ok(crossingWindow.count > 0 && crossingWindow.count < geometry.index.count);
  signs.update(660 - 1, 'low');
  assert.deepEqual(geometry.drawRange, crossingWindow, 'staying in the same sector keeps the batch');
  signs.update(7900, 'high');
  assert.ok(geometry.drawRange.start > crossingWindow.start, 'the streamed batch follows the player');
  signs.update(11000, 'low');
  assert.equal(geometry.drawRange.count, 0, 'there is no late draw of an empty sector');
  let disposed = false;
  geometry.addEventListener('dispose', () => { disposed = true; });
  signs.dispose();
  assert.ok(disposed);
});

test('side street STOP and one-way signs face the alley, whose arrow points down the driven avenue', async () => {
  const entry = new URL('../src/tokyo-road-sign-plan.ts', import.meta.url);
  assert.ok(existsSync(entry), 'Tokyo has no roadway-aware sign positions');
  const { TOKYO_ROAD_SIGNS } = await import(entry);
  const align = createTokyoPlacer(), target = new Object3D();
  for (const link of TOKYO_SIDE_STREETS) {
    const stop = TOKYO_ROAD_SIGNS.find(sign => sign.face === 'stop' && Math.sign(sign.lateral) === link.side);
    assert.ok(stop, `side street at ${link.from} has an approaching STOP sign`);
    assert.ok(Math.abs(stop.lateral) > 16 && Math.abs(stop.lateral) < 23);
    assert.ok(link.side < 0 ? stop.at >= link.to : stop.at <= link.from, 'STOP stands on the inbound driver’s left');
    const oneWay = TOKYO_ROAD_SIGNS.find(sign => sign.face === (link.side < 0 ? 'oneWayLeft' : 'oneWayRight'));
    assert.ok(oneWay && Math.abs(oneWay.at - (link.from + link.to) / 2) < 2);
    const { right, forward } = trackFrame('tokyo', oneWay.at);
    align(target, oneWay);
    const along = new Vector3(link.side, 0, 0).applyQuaternion(target.quaternion);
    assert.ok(along.dot(new Vector3(...forward)) > .99, 'the arrow points along the route in world space');
    const facing = new Vector3(0, 0, 1).applyQuaternion(target.quaternion);
    assert.ok(facing.dot(new Vector3(...right)) * link.side > .99, 'the face points toward the alley');
  }
  const crossings = TOKYO_ROAD_SIGNS.filter(sign => sign.face === 'crossing');
  assert.ok(crossings.some(sign => Math.abs(sign.at - (TOKYO_CROSSING - 16)) <= 4));
  assert.ok(TOKYO_ROAD_SIGNS.every(sign => sign.at < TOKYO_RAIL.from || sign.at > TOKYO_RAIL.to));
});

test('Tokyo signs stay beyond player lanes and clear existing buildings, street hardware and vegetation', async () => {
  const { TOKYO_ROAD_SIGNS } = await import('../src/tokyo-road-sign-plan.ts');
  const index = createClashIndex();
  for (const item of tokyoLayout()) {
    if (['tower', 'tower_far', 'commuter_car'].includes(item.piece)) continue;
    index.add(placedSlabs(item, footprintBoxes(item.piece)), item.piece);
  }
  for (const item of [...tokyoStreetInfraPlan(), ...tokyoResidentialPoles()]) {
    if (!TOKYO_INFRA_FLAT.has(item.piece)) index.add(tokyoInfraSlabs(item), item.piece);
  }
  for (let chunk = 0; chunk * SCENERY_CHUNK_METRES <= RACE_TRACKS.tokyo.length; chunk++) {
    for (const item of landmarkSafePlan('tokyo', chunk, false, true)) index.add(tokyoPropSlabs(item), item.kind);
    for (const item of detailSetPlan('tokyo', chunk, 'high', null, true)) {
      for (const spot of [item, { ...item, side: -item.side }]) index.add(tokyoPropSlabs(spot), spot.kind);
    }
  }
  const place = createTokyoPlacer(), object = new Object3D();
  for (const sign of TOKYO_ROAD_SIGNS) {
    const model = tokyoRoadSignModel(sign.face), positions = model.getAttribute('position');
    const post = new Box3(), head = new Box3(), vertex = new Vector3();
    for (let i = 0; i < positions.count; i++) {
      vertex.fromBufferAttribute(positions, i);
      (vertex.y < 1.9 ? post : head).expandByPoint(vertex);
    }
    post.max.y = head.min.y;
    const boxes = [post, head].map(({ min, max }) => [...min.toArray(), ...max.toArray()]);
    const laneSpan = sign.branch ? 4.32 : 15;
    const lateral = Math.abs(sign.lateral);
    const [x0, , z0, x1, , z1] = boxes[0];
    const reach = Math.max(-x0, x1) * Math.abs(Math.cos(sign.yaw)) + Math.max(-z0, z1) * Math.abs(Math.sin(sign.yaw));
    assert.ok(lateral - reach >= laneSpan, `${sign.face} crosses the ground-level lane edge`);
    place(object, sign);
    if (!sign.branch) assert.equal(blocksTokyoShortcut(object.position.x, object.position.z, 1.7), false, `${sign.face} is in a shortcut corridor`);
    const slabs = placedSlabs(sign, boxes);
    assert.equal(index.clash(slabs), undefined, `${sign.face} at ${sign.at} intersects existing scenery`);
    index.add(slabs, sign.face);
    model.dispose();
  }
});

test('road sign plates have a physical thickness and a differently textured rear', () => {
  const mesh = new Mesh(tokyoRoadSignModel('speed30'), new MeshBasicMaterial());
  const point = new Vector3(.23, 2.76, 0);
  const strike = side => new Raycaster(point.clone().setZ(side * 2), new Vector3(0, 0, -side)).intersectObject(mesh)[0];
  const front = strike(1), rear = strike(-1);
  assert.ok(front.face.normal.z > .99 && rear.face.normal.z < -.99);
  assert.ok(front.point.z - rear.point.z > .02, 'the metal wraps an actual plate');
  assert.ok(front.uv.distanceTo(rear.uv) > .1, 'the rear does not mirror the speed artwork');
  mesh.geometry.dispose();
  mesh.material.dispose();
});
