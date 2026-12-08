import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { CANYON_GAP, CANYON_LENGTH } from '../src/track-profile-road.ts';
import { createClassicRoadRender } from '../src/classic-road-render.ts';
import { putInstance, roadRibbon } from '../src/geometry.ts';
import { raceTrack } from '../src/race-tracks.ts';
import { ROAD_LIMIT } from '../src/game.js';
import { CAR_HALF_WIDTH } from '../src/road-falls.ts';

test('Canyon replaces the plain van batch with one compact, opaque rail end batch', () => {
  const scenery = createClassicTrackScenery(new THREE.Scene());
  const [,,, ends] = scenery.groups.canyon.children;
  assert.match(ends.geometry.name, /reflective guardrail ends/);
  assert.equal(scenery.groups.canyon.children.length, 4);
  assert.ok(ends.isInstancedMesh && ends.material.vertexColors);
  assert.equal(ends.material.transparent, false);
  assert.equal(ends.geometry.groups.length, 0);
  const positions = ends.geometry.getAttribute('position');
  assert.ok(positions.count <= 120);
  const colors = ends.geometry.getAttribute('color');
  const amber = new THREE.Color('#e6ac49');
  assert.ok(Array.from({ length: colors.count }, (_, i) => colors.getX(i))
    .some(red => Math.abs(red - amber.r) < 1e-5));
  scenery.dispose();
});

test('Canyon rail posts seat on drawn curb chords without entering car reach or bridging the gap', () => {
  const scenery = createClassicTrackScenery(new THREE.Scene());
  const route = classicRoadRoute('canyon');
  const [,,, ends] = scenery.groups.canyon.children;
  const vertices = ends.geometry.getAttribute('position');
  const matrix = new THREE.Matrix4(), curbMatrix = new THREE.Matrix4();
  const rows = 8, box = new THREE.BoxGeometry(), material = new THREE.MeshBasicMaterial();
  const mesh = () => new THREE.InstancedMesh(box, material, rows * 3);
  const road = new THREE.Mesh(roadRibbon(rows), material), curbs = mesh();
  const render = createClassicRoadRender({ road, curbs, laneLines: mesh(), edgeLines: mesh(),
    railLights: mesh(), tunnelRoofs: mesh(), tunnelWalls: mesh(), shortcutDeck: mesh(), surfaceMarks: mesh() },
  rows, putInstance, .5);
  const { sections } = raceTrack('canyon');
  const point = new THREE.Vector3(), origin = new THREE.Vector3(), seat = new THREE.Vector3();
  const direction = new THREE.Vector3(), heading = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  const visited = new Set();
  for (let distance = 0; distance <= CANYON_LENGTH + 240; distance += 240) {
    scenery.update('canyon', route, distance, 'high');
    const first = distance - 120;
    for (let j = 0; j < ends.count; j++) {
      const sector = first + j * 60;
      const slot = ((sector + 120) / 60) % ends.count; // high-tier ring begins at -120m
      ends.getMatrixAt(slot, matrix);
      seat.setFromMatrixPosition(matrix);
      if (sector < 0 || sector + 12 > CANYON_LENGTH || (sector < CANYON_GAP.to && sector + 12 > CANYON_GAP.from)) {
        assert.ok(seat.y < -800, `hidden slot at ${sector}m`);
        continue;
      }
      if (visited.has(sector)) continue;
      render.update('canyon', route, sector, sections, false, true);
      const [x, z] = route.point(sector);
      const sectorOrigin = new THREE.Vector3(x, route.elevation(sector), z);
      // Row five of the real 12m road renderer begins at the tier-independent sector.
      curbs.getMatrixAt(10, curbMatrix);
      origin.setFromMatrixPosition(curbMatrix).add(sectorOrigin);
      if (seat.distanceTo(origin) > 1) curbs.getMatrixAt(11, curbMatrix);
      origin.setFromMatrixPosition(curbMatrix).add(sectorOrigin);
      direction.set(0, 0, -1).transformDirection(curbMatrix);
      heading.set(0, 0, -1).transformDirection(matrix);
      assert.ok(heading.distanceTo(direction) < 1e-5, `rail follows exact curb slope at ${sector}m`);
      up.set(0, 1, 0).transformDirection(matrix);
      right.crossVectors(direction, up);
      assert.ok(seat.sub(origin).addScaledVector(up, -.36).length() < 1e-3, `posts seat at ${sector}m`);
      for (let v = 0; v < vertices.count; v++) {
        point.fromBufferAttribute(vertices, v).applyMatrix4(matrix);
        assert.ok(route.offset(point.x, point.z, 32) > ROAD_LIMIT + CAR_HALF_WIDTH + .2,
          `at least 0.2m beyond car reach at ${sector}m`);
        if (vertices.getY(v) < 1e-5) {
          point.sub(origin);
          assert.ok(Math.abs(point.dot(right)) < .275 && Math.abs(point.dot(direction)) < 6
            && point.dot(up) > .35 && point.dot(up) < .37, `anchor inside curb cap at ${sector}m`);
        }
      }
      visited.add(sector);
    }
  }
  assert.ok(visited.size >= 160);
  assert.ok(!visited.has(3720) && !visited.has(3780));
  box.dispose(); road.geometry.dispose(); material.dispose(); scenery.dispose();
});
