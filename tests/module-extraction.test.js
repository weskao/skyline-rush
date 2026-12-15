import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Group, PerspectiveCamera, Vector3 } from 'three';

const source = name => readFileSync(new URL('../src/' + name, import.meta.url), 'utf8');
const seams = [
  ['showcase-visibility.js', 'createShowroomClearShare', 'world.js', 'function showroomClearShare('],
  ['tokyo-settle-props.js', 'settleTokyoProps', 'world-tour-scenery.js', 'function settleTokyoProps('],
  ['world-tour-detail-plan.js', 'filterTourDetailPlan', 'world-tour-scene.js', 'const authored=id==='],
];

test('World Tour separates showroom visibility, Tokyo prop settling and detail selection from orchestration', async () => {
  for (const [path, name, oldPath, implementation] of seams) {
    const module = await import('../src/' + path);
    assert.equal(typeof module[name], 'function', name);
    assert.ok(!source(oldPath).includes(implementation), oldPath);
  }
});

test('Showroom visibility returns full clearance with a hidden occluder group', async () => {
  const { createShowroomClearShare } = await import('../src/showcase-visibility.js');
  const scene = new Group(), world = new Group(), player = new Group();
  world.name = 'World Tour authored scenery';
  world.visible = false;
  scene.add(world, player);
  const clear = createShowroomClearShare(world, new PerspectiveCamera(), new PerspectiveCamera(), player);
  assert.equal(clear(new Vector3(), new Vector3()), 1);
});

test('showroom occlusion fitting receives initialized camera vectors', () => {
  const world = source('world.js');
  const initialized = world.indexOf('const lookTarget = new THREE.Vector3();');
  const use = world.indexOf('= createShowcaseOcclusionFit({');
  assert.ok(initialized >= 0 && use > initialized, 'construct the camera fit after its vectors exist');
});
