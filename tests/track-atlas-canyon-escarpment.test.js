import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createAuroraEscarpment } from '../src/aurora-escarpment.ts';
import { updateClassicCliffs } from '../src/classic-cliffs.ts';
import { canyonCliffAt, createCanyonEscarpment } from '../src/canyon-escarpment.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';

test('finite Canyon replaces the old cone layer without touching endless or Aurora', () => {
  const scene = new THREE.Scene();
  const legacy = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 5), new THREE.MeshBasicMaterial(), 40);
  const aurora = createAuroraEscarpment(scene);
  const route = classicRoadRoute('canyon');
  let active = false;
  const canyon = { update: () => { active = true; }, hide: () => { active = false; } };
  const update = (id, finite, r = route) => updateClassicCliffs(legacy, aurora, id, r, 90, 'low', finite,
    () => [0, 0, 0], (_, x) => x, canyon);
  try {
    update('canyon', true);
    assert.equal(legacy.visible, false, 'old cones should not be drawn behind the authored Canyon escarpment');
    assert.equal(active, true);
    update('canyon', false);
    assert.equal(legacy.visible, true);
    assert.equal(active, false);
    update('aurora', true, classicRoadRoute('aurora'));
    assert.equal(active, false);
    assert.equal(legacy.visible, false);
    assert.ok(scene.children.some(x => x.name === 'Aurora snow-layered escarpment' && x.visible));
  } finally { aurora.dispose(); legacy.dispose(); legacy.geometry.dispose(); legacy.material.dispose(); }
});

test('layered sandstone stays in one cached batch outside the flight path and the last vista', () => {
  const scene = new THREE.Scene(), route = classicRoadRoute('canyon');
  const cliffs = createCanyonEscarpment(scene);
  const matrix = new THREE.Matrix4(), point = new THREE.Vector3();
  let draws = 0;
  try {
    cliffs.update(route, 3670, 'high');
    const mesh = scene.children[0];
    assert.equal(scene.children.length, 1);
    assert.ok(mesh.isInstancedMesh && mesh.material.vertexColors && !mesh.material.transparent);
    assert.ok(mesh.geometry.index.count / 3 <= 80);
    assert.equal(mesh.count, 40);
    const version = mesh.instanceMatrix.version;
    const origin = mesh.position.clone();
    cliffs.update(route, 3671, 'high');
    assert.equal(mesh.instanceMatrix.version, version, 'no upload within a bay');
    assert.notDeepEqual(mesh.position.toArray(), origin.toArray(), 'keep the camera origin continuous');
    const positions = mesh.geometry.getAttribute('position');
    for (const distance of [75, 3672, 3810, 5900, 7850, 9980, 10100]) {
      cliffs.update(route, distance, 'medium');
      assert.equal(mesh.count, 30);
      const first = Math.max(0, Math.floor(distance / 75) - 2);
      for (let i=0;i<mesh.count;i++) {
        const rock = canyonCliffAt(first+Math.floor(i/2), i%2 ? 1 : -1);
        mesh.getMatrixAt(i, matrix);
        if (rock.metres >= 7550 && rock.lane > 0) assert.ok(rock.height < 24);
        const [ox,oz] = route.point(rock.metres);
        const [ix,iz] = route.point(rock.metres, Math.sign(rock.lane));
        for (let v=0;v<positions.count;v++) {
          point.fromBufferAttribute(positions,v).applyMatrix4(matrix);
          const away = (point.x-ox)*(ix-ox)+(point.z-oz)*(iz-oz);
          assert.ok(away > (rock.metres>=3450&&rock.metres<=4100 ? 55 : 28), 'mesh stays behind the rock shelf');
        }
      }
      draws += scene.children.filter(x => x.visible).length;
    }
    assert.equal(draws, 7);
    cliffs.hide();
    assert.equal(mesh.visible, false);
  } finally { cliffs.dispose(); }
  assert.equal(scene.children.length, 0);
});
