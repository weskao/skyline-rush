import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { profileLength } from '../src/track-profile-road.ts';

const fixture = () => createClassicTrackScenery(new THREE.Scene());
const route = {
  point: (distance, lane = 0) => [lane, -distance],
  heading: () => 0,
};
const distinct = (attribute, read) => new Set(Array.from({ length: attribute.count },
  (_, i) => read(attribute, i))).size;

test('Canyon pools continuous sandstone profiles with baked horizontal strata', () => {
  const scenery = fixture();
  const [body] = scenery.groups.canyon.children;
  const colors = body.geometry.getAttribute('color');
  assert.ok(body.material.vertexColors && colors);
  assert.ok(distinct(colors, (a, i) => a.getX(i)) >= 4);
  assert.ok(distinct(body.geometry.getAttribute('position'), (a, i) => a.getY(i)) >= 6);
  scenery.dispose();
});

test('Aurora foliage and snow have three tiers; roadside reflectors share the detail batch', () => {
  const scenery = fixture();
  const [tree, , snow, detail] = scenery.groups.aurora.children;
  for (const mesh of [tree, snow]) {
    assert.ok(distinct(mesh.geometry.getAttribute('position'), (a, i) => a.getY(i)) >= 6);
  }
  assert.ok(detail.material.vertexColors && detail.geometry.getAttribute('color'));
  assert.ok(distinct(detail.geometry.getAttribute('color'), (a, i) => a.getX(i)) >= 3);
  scenery.dispose();
});

test('refinements stay within the four opaque pooled batches and clear the road', () => {
  const scenery = fixture();
  const transform = new THREE.Matrix4();
  for (const id of ['canyon', 'aurora']) {
    for (const [tier, expected] of [['low', 8], ['high', 24]]) {
      scenery.update(id, route, 0, tier);
      assert.equal(scenery.groups[id].children.length, 4);
      for (const mesh of scenery.groups[id].children) {
        assert.ok(mesh.isInstancedMesh);
        assert.equal(mesh.count, expected);
        assert.equal(mesh.material.transparent, false);
        assert.equal(mesh.geometry.groups.length, 0);
        mesh.geometry.computeBoundingBox();
        for (let i = 0; i < expected; i++) {
          mesh.getMatrixAt(i, transform);
          const box = mesh.geometry.boundingBox.clone().applyMatrix4(transform);
          assert.ok(box.max.x < -24 || box.min.x > 24);
        }
      }
    }
  }
  scenery.dispose();
});

test('full Canyon and Aurora alignments keep pooled mesh bounds outside the racing surface', () => {
  const scenery = fixture();
  const transform = new THREE.Matrix4(), corner = new THREE.Vector3();
  for (const id of ['canyon', 'aurora']) {
    const profile = classicRoadRoute(id);
    const meshes = scenery.groups[id].children;
    for (const mesh of meshes) mesh.geometry.computeBoundingBox();
    for (let distance = 0; distance <= profileLength(id); distance += 240) {
      scenery.update(id, profile, distance, 'high');
      for (const [layer, mesh] of meshes.entries()) {
        if (id === 'canyon' && layer === 3) continue; // Authored curb ends have their own whole-route contact test.
        const { min, max } = mesh.geometry.boundingBox;
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, transform);
          for (const tx of [0, .5, 1]) for (const tz of [0, .5, 1]) {
            corner.set(THREE.MathUtils.lerp(min.x, max.x, tx), 0, THREE.MathUtils.lerp(min.z, max.z, tz))
              .applyMatrix4(transform);
            assert.ok(profile.offset(corner.x, corner.z, 32) > 14,
              `${id} at ${distance}m: scenery extends into the road apron`);
          }
        }
      }
    }
  }
  scenery.dispose();
});
