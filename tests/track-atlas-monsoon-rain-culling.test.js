import test from 'node:test';
import assert from 'node:assert/strict';
import { Frustum, Group, Matrix4, OrthographicCamera, Vector3 } from 'three';
import { makeMonsoonRain } from '../src/courses/monsoon-scene-rain.ts';

test('Monsoon rain has a static complete fall volume and can skip a draw outside the view', () => {
  const group = new Group();
  const seed = n => (Math.sin(n * 21.13) * 591.46 % 1 + 1) % 1;
  const update = makeMonsoonRain(group, 360, 600, 'high', seed,
    (s, lateral) => new Vector3(s + 8200, 25 + .03 * s + Math.sin(s / 40), lateral - 2550));
  const rain = group.getObjectByName('monsoon-animated-rain');
  assert.equal(rain.frustumCulled, true);
  const bounds = rain.geometry.boundingSphere, aabb = rain.geometry.boundingBox;
  assert.ok(bounds?.radius > 0 && aabb && !aabb.isEmpty());
  const point = new Vector3();
  for (const time of [-100.17, -1, 0, 1, 2, 123.47, 5119.1, 7.91]) {
    update(time, false, 'high');
    const attr = rain.geometry.attributes.position;
    for (let n = 0; n < rain.geometry.drawRange.count; n++) {
      point.fromBufferAttribute(attr, n);
      assert.ok(aabb.containsPoint(point) && bounds.containsPoint(point));
    }
    assert.equal(rain.geometry.boundingSphere, bounds);
  }
  function sees(x) {
    const cam = new OrthographicCamera(-150, 150, 100, -100, 1, 400), c = bounds.center;
    cam.position.set(x, c.y, c.z+180);
    cam.lookAt(x, c.y, c.z);
    cam.updateMatrixWorld();
    const f = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    rain.updateMatrixWorld();
    return f.intersectsObject(rain);
  }
  assert.equal(sees(bounds.center.x), true);
  assert.equal(sees(bounds.center.x+400), false);
  update(8, true, 'high');
  assert.equal(rain.visible, false, 'reduced motion still omits animated drops');
  rain.geometry.dispose();
  rain.material.dispose();
});
