import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Scene, Vector3 } from 'three';
import { createAuroraEscarpment } from '../src/aurora-escarpment.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';

test('the Aurora inner bend adds one buried shelf to the existing batch, only at non-Low surface quality', () => {
  const route = classicRoadRoute('aurora');
  const scene = new Scene();
  const cliff = createAuroraEscarpment(scene);
  const road = Array.from({ length: 5001 }, (_, i) => route.point(i * 2));
  const matrix = new Matrix4();
  try {
    cliff.update(route, 3450, 'high', 'low');
    const batch = scene.getObjectByName('Aurora snow-layered escarpment');
    const count = batch.count, geometry = batch.geometry, material = batch.material;
    const old = batch.instanceMatrix.array.slice(0, count * 16);
    cliff.update(route, 3450, 'high');
    assert.equal(scene.getObjectByName(batch.name), batch);
    assert.equal(batch.geometry, geometry);
    assert.equal(batch.material, material);
    assert.equal(batch.count, count + 1);
    assert.deepEqual(batch.instanceMatrix.array.slice(0, count * 16), old);
    batch.getMatrixAt(count, matrix);
    const [x,z] = route.point(3474, -43);
    assert.ok(Math.hypot(matrix.elements[12] - x, matrix.elements[14] - z) < 0.005);
    const point = new Vector3();
    for (let i = 0; i < geometry.attributes.position.count; i++) {
      point.fromBufferAttribute(geometry.attributes.position, i).applyMatrix4(matrix);
      assert.ok(road.every(([rx, rz]) => Math.hypot(point.x - rx, point.z - rz) > 28));
    }
    cliff.update(route, 3450, 'high', 'low');
    assert.equal(batch.count, count);
    cliff.update(route, 3450, 'medium');
    assert.equal(batch.count, 17);
    cliff.update(route, 3540, 'medium');
    assert.equal(batch.count, 16);
  } finally {
    cliff.dispose();
  }
});
