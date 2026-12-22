import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, DoubleSide, MeshBasicMaterial, Scene } from 'three';
import { createSectionSign } from '../src/section-sign-fleet.ts';

test('the section sign post stops under the panel, so it never stands in front of the words', () => {
  const { group, panel } = createSectionSign(new Scene(), new MeshBasicMaterial({ side: DoubleSide }));
  group.updateMatrixWorld(true);
  const face = new Box3().setFromObject(panel), post = new Box3().setFromObject(group.children.find(child => child !== panel));
  assert.ok(post.max.y <= face.min.y + 1e-6, `post top ${post.max.y}, panel bottom ${face.min.y}`);
  assert.ok(post.max.y >= face.min.y - 1e-6, 'the panel still rests on its post');
  assert.equal(post.min.y, 0);
  assert.deepEqual([face.min.y, face.max.y, face.max.x - face.min.x], [4.25, 5.75, 8], 'the panel keeps its place and size');
});
