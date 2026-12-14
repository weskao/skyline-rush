import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Scene, PerspectiveCamera, Matrix4 } from 'three';
import { RACE_TRACKS } from '../src/game.js';
import { createWorldTourScene } from '../src/world-tour-scene.js';
import { warmupShaders } from '../src/shader-warmup.ts';

test('hidden Taipei shader rack avoids matrix traversal but warms every existing variant after a rebase', () => {
  const graph = new Scene(), view = createWorldTourScene(graph);
  const update = metres => view.update('taipei', metres, 'high', RACE_TRACKS.taipei.sections);
  try {
    update(5030);
    const rack = graph.getObjectByName('shader rack taipei');
    assert.ok(rack && !rack.visible);
    const nodes = [], touched = new Set();
    rack.traverse(object => {
      if (object === rack) return;
      nodes.push(object);
      const updateMatrixWorld = object.updateMatrixWorld;
      object.updateMatrixWorld = function (force) {
        touched.add(this);
        return updateMatrixWorld.call(this, force);
      };
    });
    const draws = nodes.filter(object => object.isMesh);
    assert.ok(nodes.length > 100 && draws.some(object => object.isInstancedMesh));
    assert.ok(graph.getObjectByName('Taipei river shader sample'));
    graph.updateMatrixWorld(true);
    assert.equal(touched.size, 0, 'invisible compiled variants must not traverse once per render pass');

    update(9230);
    graph.updateMatrixWorld(true);
    assert.equal(touched.size, 0);
    assert.equal(graph.getObjectByName('shader rack taipei'), rack);
    const expectedMatrix = object => {
      const here = object.matrixAutoUpdate
        ? new Matrix4().compose(object.position, object.quaternion, object.scale) : object.matrix.clone();
      return object.parent ? expectedMatrix(object.parent).multiply(here) : here;
    };
    const expected = nodes.map(object => expectedMatrix(object).elements.slice(12, 15));
    assert.ok(nodes.some((object, i) => object.matrixWorld.elements.slice(12, 15).some((x, j) => x !== expected[i][j])),
      'hidden child matrices actually remain stale across rebase');
    const flags = [rack, ...nodes].map(object => [object.visible, object.frustumCulled]);
    const targets = [], renderTarget = {};
    let rendered = false;
    const renderer = {
      setRenderTarget(target) { targets.push(target); },
      render(scene) {
        rendered = true;
        assert.equal(scene, graph);
        assert.ok(rack.visible && !rack.frustumCulled);
        scene.updateMatrixWorld();
        assert.equal(touched.size, nodes.length);
        assert.ok(draws.every(object => object.visible && !object.frustumCulled));
        assert.deepEqual(nodes.map(object => object.matrixWorld.elements.slice(12, 15)), expected);
      },
    };
    warmupShaders(renderer, graph, new PerspectiveCamera(), renderTarget);
    assert.ok(rendered);
    assert.deepEqual(targets, [renderTarget, null]);
    assert.deepEqual([rack, ...nodes].map(object => [object.visible, object.frustumCulled]), flags);
    touched.clear();
    graph.updateMatrixWorld(true);
    assert.equal(touched.size, 0, 'warmup restoration must not reactivate hidden work');

    view.update('alpine', 5030, 'high', RACE_TRACKS.alpine.sections);
    const unchanged = graph.getObjectByName('shader rack alpine');
    assert.ok(unchanged && !unchanged.visible);
    let calls = 0;
    const control = unchanged.children[0], updateControl = control.updateMatrixWorld;
    control.updateMatrixWorld = function (force) { calls++; return updateControl.call(this, force); };
    graph.updateMatrixWorld(true);
    assert.equal(calls, 1, 'non-Taipei rack behavior remains unchanged');
  } finally {
    view.dispose();
  }
});
