import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BoxGeometry, Group, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { inspectShowcase } from '../src/world-showcase-inspection.js';

test('showcase inspection projects actual car meshes and retains player-only framing fields', () => {
  const camera = new PerspectiveCamera(50, 1, .1, 100);
  camera.position.z = 10;
  const target = new Vector3();
  const make = (x, y, visible, jets) => {
    const car = new Group();
    car.position.set(x, y, 0);
    car.visible = visible;
    const body = new Mesh(new BoxGeometry(2, 1, 2));
    car.add(body);
    car.updateMatrixWorld(true);
    Object.assign(car.userData, { body, jets: { visible: jets } });
    return car;
  };
  const player = make(0, 1, true, true), rival = make(2, 0, false, false);
  const bounds = { minX: -.25, maxX: .25 };
  const models = inspectShowcase(camera, player, [rival], target, (...args) => {
    assert.deepEqual(args, [camera.position, target, camera]);
    return .84;
  }, (...args) => {
    assert.deepEqual(args, [camera.position, target, true, undefined, camera.fov]);
    return bounds;
  });
  assert.deepEqual(models.map(({ name, visible, jetsVisible, worldY }) => ({ name, visible, jetsVisible, worldY })), [
    { name: 'YOU', visible: true, jetsVisible: true, worldY: 1 },
    { name: 'RIVAL 1', visible: false, jetsVisible: false, worldY: 0 },
  ]);
  assert.equal(models[0].x, 0);
  assert.ok(models[0].y > 0 && models[1].x > 0);
  assert.ok(models.every(({ z, screenWidth }) => z > -1 && z < 1 && screenWidth > 0 && screenWidth < 1));
  assert.equal(models[0].bodyClearShare, .84);
  assert.equal(models[0].carBounds, bounds);
  assert.equal('bodyClearShare' in models[1], false);
  assert.equal('carBounds' in models[1], false);
  assert.doesNotMatch(readFileSync(new URL('../src/world.js', import.meta.url), 'utf8'), /screenWidth:maxX-minX/);
});
