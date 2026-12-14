import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Scene, Vector3 } from 'three';
import { createCircuitScene } from '../src/circuit-scene.ts';
import { CIRCUIT_HALF_WIDTH, CIRCUIT_LENGTH, CIRCUIT_RADIUS } from '../src/circuit-track.ts';

test('Harbor reuses one static submission for both full rail rings across tiers and laps', () => {
  const scene = new Scene(), course = createCircuitScene(scene);
  const root = scene.getObjectByName('Harbor Circuit');
  assert.equal(root.children.length, 0);
  course.update(46, 'low');
  const rail = root.getObjectByName('Harbor guardrail pair');
  assert.ok(rail?.isInstancedMesh, 'both guardrails must be submitted together');
  assert.equal(rail.count, 2);
  assert.ok(rail.geometry.type === 'TorusGeometry');
  assert.equal(rail.material.color.getHexString(), 'e3a96a');
  assert.equal(rail.geometry.index.count / 3 * rail.count, 10240);
  scene.updateMatrixWorld(true);
  const shape = new Matrix4(), actual = new Vector3(), expected = new Vector3();
  for (const [index, side] of [-1,1].entries()) {
    rail.getMatrixAt(index, shape);
    const scale = (CIRCUIT_RADIUS + side * CIRCUIT_HALF_WIDTH) / CIRCUIT_RADIUS;
    for (let i = 0; i < rail.geometry.attributes.position.count; i++) {
      actual.fromBufferAttribute(rail.geometry.attributes.position, i).applyMatrix4(shape).applyMatrix4(rail.matrixWorld);
      expected.fromBufferAttribute(rail.geometry.attributes.position, i).multiply(new Vector3(scale,scale,1))
        .applyAxisAngle(new Vector3(1,0,0),Math.PI/2).add(rail.position).add(root.position);
      assert.ok(actual.distanceTo(expected) < .00003, 'rail shape stays at its original world position');
    }
  }
  const prior = rail.instanceMatrix.version;
  course.update(CIRCUIT_LENGTH + 46, 'high', 0);
  assert.strictEqual(root.getObjectByName(rail.name), rail);
  assert.equal(rail.instanceMatrix.version, prior);
  let geometry = 0, material = 0, instance = 0;
  rail.geometry.addEventListener('dispose', () => geometry++);
  rail.material.addEventListener('dispose', () => material++);
  rail.addEventListener('dispose', () => instance++);
  course.dispose(); course.dispose();
  assert.deepEqual([geometry,material,instance], [1,1,1]);
});
