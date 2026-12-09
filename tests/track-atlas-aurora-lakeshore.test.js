import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { CLASSIC_CURB, createClassicRoadRender } from '../src/classic-road-render.ts';
import { putInstance, roadRibbon } from '../src/geometry.ts';
import { raceTrack } from '../src/race-tracks.ts';
import { ROAD_LIMIT } from '../src/game.js';
import { CAR_HALF_WIDTH } from '../src/road-falls.ts';

test('Aurora lake rim replaces the generic stand with a snow and ice toe in the same opaque batch', () => {
  const scenery = createClassicTrackScenery(new THREE.Scene());
  const [,,, bank] = scenery.groups.aurora.children;
  assert.equal(scenery.groups.aurora.children.length, 4);
  assert.match(bank.geometry.name, /snowbank and ice toe/);
  assert.ok(bank.isInstancedMesh && bank.material.vertexColors);
  assert.equal(bank.material.transparent, false);
  assert.equal(bank.geometry.groups.length, 0);
  assert.ok(bank.geometry.getAttribute('position').count <= 120);
  const colors = bank.geometry.getAttribute('color');
  for (const tint of ['#667e92', '#d4e4ef', '#edac52']) {
    const { r, g, b } = new THREE.Color(tint);
    assert.ok(Array.from({ length: colors.count }, (_, i) => i).some(i =>
      Math.abs(colors.getX(i) - r) < 1e-5 && Math.abs(colors.getY(i) - g) < 1e-5
      && Math.abs(colors.getZ(i) - b) < 1e-5), `visible tint ${tint}`);
  }
  scenery.dispose();
});

test('lake-facing Aurora snowbanks seat on real pitched curb caps, with no vertex in car reach', () => {
  const scenery = createClassicTrackScenery(new THREE.Scene());
  const route = classicRoadRoute('aurora');
  const [,,, bank] = scenery.groups.aurora.children;
  const vertices = bank.geometry.getAttribute('position');
  const material = new THREE.MeshBasicMaterial(), box = new THREE.BoxGeometry(), rows = 8;
  const mesh = () => new THREE.InstancedMesh(box, material, rows * 3);
  const road = new THREE.Mesh(roadRibbon(rows), material), curbs = mesh();
  const render = createClassicRoadRender({ road, curbs, laneLines: mesh(), edgeLines: mesh(),
    railLights: mesh(), tunnelRoofs: mesh(), tunnelWalls: mesh(), shortcutDeck: mesh(), surfaceMarks: mesh() },
  rows, putInstance, .5);
  const { length, sections } = raceTrack('aurora');
  const bankMatrix = new THREE.Matrix4(), curbMatrix = new THREE.Matrix4();
  const origin = new THREE.Vector3(), seat = new THREE.Vector3(), point = new THREE.Vector3(), up = new THREE.Vector3();
  const ray = new THREE.Raycaster(), probeMesh = new THREE.Mesh(bank.geometry, bank.material);
  const rayStart = new THREE.Vector3(), rayTarget = new THREE.Vector3();
  let lakeRays = 0, runoutMarkers = 0;
  for (let sector = 0; sector <= length + 300; sector += 60) {
    scenery.update('aurora', route, sector, 'medium');
    scenery.update('aurora', route, sector, 'low');
    bank.getMatrixAt(2, bankMatrix);
    if (sector + 12 > length + 220 || sections.some(s => s.type === 'tunnel' && sector < s.to && sector + 12 > s.from)) {
      assert.ok(seat.setFromMatrixPosition(bankMatrix).y < -800, 'no bank at a tunnel wall or beyond the reviewed 220 m runout');
      continue;
    }
    render.update('aurora', route, sector, sections, false, true);
    const lake = sector < 1990, right = lake || (sector / 60) % 2 === 1;
    curbs.getMatrixAt(right ? 11 : 10, curbMatrix); // row five, always lake-facing in this first region
    const [x, z] = route.point(sector);
    origin.setFromMatrixPosition(curbMatrix).add(new THREE.Vector3(x, route.elevation(sector), z));
    up.set(0, 1, 0).transformDirection(curbMatrix);
    assert.ok(seat.setFromMatrixPosition(bankMatrix).sub(origin)
      .addScaledVector(up, -(CLASSIC_CURB.height / 2 - .02)).length() < 1e-3, `actual curb seat at ${sector}m`);
    for (let i = 0; i < vertices.count; i++) {
      point.fromBufferAttribute(vertices, i);
      assert.ok(Math.abs(point.x) < CLASSIC_CURB.width / 2, 'whole mesh sits within concrete cap width');
      point.applyMatrix4(bankMatrix);
      assert.ok(route.offset(point.x, point.z, 32) > ROAD_LIMIT + CAR_HALF_WIDTH + .2,
        `body projection outside car reach at ${sector}m`);
    }
    if (sector > length) runoutMarkers++;
    if (!lake) continue;
    probeMesh.matrixWorld.copy(bankMatrix);
    for (const z of [-.75, .35]) {
      rayStart.set(-1.5, .85, z).applyMatrix4(bankMatrix);
      rayTarget.set(0, -.05, z).applyMatrix4(bankMatrix);
      assert.ok(route.offset(rayStart.x, rayStart.z, 32) <= ROAD_LIMIT + CAR_HALF_WIDTH + .1, 'ray begins at car edge');
      ray.set(rayStart, rayTarget.sub(rayStart).normalize());
      ray.far = 2.5;
      assert.ok(ray.intersectObject(probeMesh).length, `snow lip visible from car-side view at ${sector}m`);
      lakeRays++;
    }
  }
  assert.equal(lakeRays, 68);
  assert.equal(runoutMarkers,4,'four reflectors continue past the finish on the true curb');
  box.dispose(); road.geometry.dispose(); material.dispose(); scenery.dispose();
});
