import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import { createGarageCarShimmer } from '../src/garage-car-shimmer.ts';
import { createGarageShimmerGeometry } from '../src/garage-shimmer-car-data.ts';
import { CARS } from '../src/car-catalog.ts';

test('each car uses one indexed, texture-free silhouette geometry', () => {
  for (const { model } of Object.values(CARS)) {
    const shape = createGarageShimmerGeometry(model);
    assert.ok(shape, model);
    assert.ok(shape.index?.count > 30, model);
    assert.equal(shape.groups.length, 0);
    assert.equal(shape.attributes.uv, undefined);
    shape.computeBoundingBox();
    assert.ok(shape.boundingBox.min.z < 0 && shape.boundingBox.max.z > 0, model);
    assert.ok(shape.boundingBox.min.x < 0 && shape.boundingBox.max.x > 0, model);
    shape.dispose();
  }
  assert.equal(createGarageShimmerGeometry('pipeline-probe'), undefined);
});

test('shimmer follows the live host and never moves it; rapid switches restore old layers', () => {
  const scenery = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  const actor = new Group(), first = { car: actor };
  const oldBody = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  actor.rotation.y = .83;
  actor.add(oldBody);
  const shimmer = createGarageCarShimmer();
  try {
    assert.ok(shimmer.show(first, 'crimson-gt', 1, true));
    const proxy = actor.getObjectByName('Garage loading silhouette');
    assert.equal(proxy.userData.garageShimmer, 'crimson-gt');
    assert.equal(proxy.parent, actor);
    assert.equal(actor.rotation.y, .83);
    assert.equal(oldBody.layers.mask, 2 ** 31);
    assert.equal(scenery.layers.mask, 1);
    shimmer.show(first, 'crimson-gt', 3, false);
    assert.equal(actor.getObjectByName('Garage loading silhouette'), proxy);
    assert.equal(proxy.material.uniforms.flowEnabled.value, 0);
    const next = { car: new Group() };
    shimmer.show(next, 'riftfin-t2', 4, true);
    assert.equal(oldBody.layers.mask, 1);
    assert.equal(actor.children.length, 1);
    assert.equal(next.car.getObjectByName('Garage loading silhouette'), proxy);
    assert.equal(proxy.userData.garageShimmer, 'riftfin-t2');
    shimmer.release(next);
    assert.equal(next.car.children.length, 0);
  } finally {
    shimmer.dispose();
    oldBody.geometry.dispose(); oldBody.material.dispose();
    scenery.geometry.dispose(); scenery.material.dispose();
  }
});
