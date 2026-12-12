import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Scene } from 'three';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';
import { CANYON_GAP } from '../src/track-profile-road.ts';

test('Canyon exposes mottled broken concrete only on the 18 existing blocks at both cut ends', () => {
  const scene = new Scene(), route = classicRoadRoute('canyon'), scenery = createClassicTrackScenery(scene);
  try {
    scenery.update('canyon', route, CANYON_GAP.from-12, 'high');
    const mesh = scene.getObjectByName('Canyon broken bridge structure');
    const {geometry, material} = mesh;
    const {color, position, atlasFractureFace, atlasPatinaMask} = geometry.attributes;
    assert.equal(atlasFractureFace?.count, position.count);
    assert.ok(atlasFractureFace.array instanceof Uint8Array, 'one byte for each vertex');
    const marked = atlasFractureFace.array.reduce((n, marked, index) => {
      if (marked) {
        assert.equal(atlasPatinaMask.getX(index), 0, 'not a ravine vertex');
        assert.ok(color.getX(index) > .2, 'not reinforcement or a shadow face');
      }
      return n + marked;
    }, 0);
    assert.equal(marked, 18 * 4, 'the gap-facing side only, not the rest of each box');
    const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>',
      fragmentShader: '#include <common>\n#include <color_fragment>' };
    material.onBeforeCompile(shader, undefined);
    const strength = shader.uniforms.atlasSandstoneDetail;
    assert.match(shader.fragmentShader, /canyonFractureStrength\s*=\s*atlasSandstoneDetail\s*\*\s*vCanyonFractureFace/);
    assert.match(shader.fragmentShader, /fractureAA[^;]*fwidth\(/);
    assert.match(shader.fragmentShader, /diffuseColor.rgb[^;]*canyonFractureStrength/);
    scenery.update('canyon', route, CANYON_GAP.from+30, 'low');
    assert.equal(strength.value, 0);
    assert.equal(mesh.geometry, geometry);
    assert.equal(mesh.material, material);
    assert.ok(!material.transparent && material.depthWrite);
    assert.equal(geometry.groups.length, 0);
  } finally { scenery.dispose(); }
});
