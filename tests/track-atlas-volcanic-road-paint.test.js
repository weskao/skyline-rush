import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createVolcanicCrownChunk } from '../src/courses/volcanic-crown-scene.ts';
import { volcanicEdgeLength } from '../src/courses/volcanic-crown.ts';

test('Volcanic paint is baked into the opaque road shader at all tiers, with continuous main-route distance', () => {
  const worlds = [
    createVolcanicCrownChunk('ground-0', 5, 'low'),
    createVolcanicCrownChunk('ground-0', 6, 'medium'),
    createVolcanicCrownChunk('ground-1', 0, 'high'),
  ];
  try {
    const roads = worlds.map(w => w.group.getObjectByName('physical-road'));
    const values = roads.map(road => {
      assert.equal(road.material.transparent, false);
      assert.equal(road.material.depthWrite, true);
      const shader = { vertexShader: THREE.ShaderLib.standard.vertexShader,
        fragmentShader: THREE.ShaderLib.standard.fragmentShader, uniforms: {} };
      road.material.onBeforeCompile(shader, null);
      assert.match(shader.vertexShader, /volcanicRoadUv = uv/);
      assert.match(shader.fragmentShader, /diffuseColor\.rgb = mix\(diffuseColor\.rgb, volcanicPaintColor, volcanicPaint\)/);
      assert.match(shader.fragmentShader, /fwidth\(volcanicRoadUv\)/);
      assert.match(road.material.customProgramCacheKey(), /volcanic-road/);
      return shader.fragmentShader;
    });
    assert.equal(values[0], values[1], 'Low and Medium retain the same driving cues');
    assert.equal(values[1], values[2], 'High does not add another material');
    const uvs = roads.map(road => road.geometry.getAttribute('uv'));
    assert.equal(uvs[0].getY(uvs[0].count - 1), uvs[1].getY(0));
    assert.equal(uvs[1].getY(uvs[1].count - 1), uvs[2].getY(0));
    assert.ok(Math.abs(uvs[2].getY(0) * 240 - volcanicEdgeLength('ground-0')) < .001);
  } finally { worlds.forEach(world => world.dispose()); }
});
