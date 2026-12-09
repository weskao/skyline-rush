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

test('Canyon grate slots form a recessed profile while sharing the opaque rail batch', () => {
  const scenery = createClassicTrackScenery(new THREE.Scene());
  const route = classicRoadRoute('canyon');
  const [,,, ends] = scenery.groups.canyon.children;
  const { grateTriangleStart } = ends.geometry.userData;
  assert.ok(Number.isInteger(grateTriangleStart), 'grate is a subset of the existing instanced geometry');
  assert.ok(ends.geometry.getAttribute('position').count <= 120);
  assert.equal(ends.geometry.groups.length, 0);

  const matrix = new THREE.Matrix4();
  const mesh = new THREE.Mesh(ends.geometry, ends.material);
  const ray = new THREE.Raycaster();
  const from = new THREE.Vector3(), target = new THREE.Vector3(), direction = new THREE.Vector3();
  const positions = ends.geometry.getAttribute('position'), colors = ends.geometry.getAttribute('color');
  const frameSide = new THREE.Vector3(), centerline = new THREE.Vector3(), curbOrigin = new THREE.Vector3();
  const seenColors = new Set(), surfaces = new Set();
  const local = new THREE.Vector3(), inverse = new THREE.Matrix4();
  // Observe from the track edge, not a vertical inspection camera through the steel beams.
  for (const sector of [5220, 6060, 6780, 7500]) {
    scenery.update('canyon', route, sector, 'medium');
    scenery.update('canyon', route, sector, 'low');
    ends.getMatrixAt(2, matrix); // A low-tier rebuild puts the current road sector in slot two.
    mesh.matrixWorld.copy(matrix);
    inverse.copy(matrix).invert();
    curbOrigin.setFromMatrixPosition(matrix);
    const [x, z] = route.point(sector + 6);
    centerline.set(x, curbOrigin.y, z);
    frameSide.set(1, 0, 0).transformDirection(matrix);
    const roadwaySide = Math.sign(centerline.sub(curbOrigin).dot(frameSide));
    for (const z of [-.3, -.15, 0, .15, .3]) {
      target.set(roadwaySide * .15, .023, z).applyMatrix4(matrix);
      from.set(roadwaySide * 1.5, .7, z).applyMatrix4(matrix);
      direction.subVectors(target, from).normalize();
      assert.ok(route.offset(from.x, from.z, 32) < ROAD_LIMIT + CAR_HALF_WIDTH + .1,
        'probe starts within car reach');
      ray.set(from, direction);
      ray.far = from.distanceTo(target) + .03;
      const hit = ray.intersectObject(mesh)[0];
      assert.ok(hit && hit.faceIndex >= grateTriangleStart, `curb grate visible from car edge at ${sector}m`);
      seenColors.add(colors.getX(hit.face.a));
      surfaces.add(Math.round(local.copy(hit.point).applyMatrix4(inverse).y*1000));
      for (const vertex of [hit.face.a, hit.face.b, hit.face.c]) {
        assert.ok(Math.abs(positions.getX(vertex)) < .275, 'grate width stays on concrete');
        assert.ok(positions.getY(vertex)>=.022 && positions.getY(vertex)<=.056,'both slot floor and cap stay just above concrete');
      }
    }
  }
  assert.ok(seenColors.size >= 2, 'visible cast-iron bars alternate with dark slots');
  assert.ok(surfaces.has(23) && surfaces.has(54),'the slot bed is physically lower than each iron bar');
  scenery.dispose();
});
