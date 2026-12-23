import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib } from 'three';
import { createDuneTerrain } from '../src/courses/dune-tempest-terrain.ts';
import { duneSandRippleLook } from '../src/courses/dune-sand-ripples.ts';
import { sampleRoute } from '../src/course-route-frame.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';

test('Dune sand carries still wind ripples up to the stone ring, never on Low', () => {
  const terrain = createDuneTerrain();
  try {
    const { material } = terrain.group.children[0];
    const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
    material.onBeforeCompile(shader, null);
    const look = shader.uniforms.atlasDuneRipple;
    assert.ok(look, 'the shared opaque terrain material draws the ripples');
    assert.equal(material.transparent, false);
    const frame = sampleRoute(graph, 'dune-s-bends', 300);
    const at = quality => { terrain.update(frame.point[0], frame.point[2], quality, { edgeId: 'dune-s-bends', localS: 300 }); return look.value; };
    assert.equal(at('low'), 0);
    assert.equal(at('high'), 1);
    assert.equal(at('medium'), .7);
    // Every wave is a whole harmonic of the 192 m tile, or a seam shows at each tile edge.
    const block = shader.fragmentShader.split('atlasDuneRipple > 0.')[1].split('duneRippleLean = ')[0];
    const waves = [...block.matchAll(/([\d.]+) \* q\.[xy]/g)].map(match => Number(match[1]));
    assert.ok(waves.length >= 14 && waves.every(Number.isInteger), `not periodic: ${waves}`);
    assert.doesNotMatch(block, /\b(?:time|clock)\b/, 'ground marks never move');
    // The references show smooth dunes: a thresholded dark crust read as leopard spots from the road.
    const tints = [...block.matchAll(/diffuseColor\.rgb [*+-]?= ([^;]+);/g)].map(match => match[1]);
    assert.deepEqual(tints, ['1. + ripple * shade * vec3(.075, .095, .12)'], 'only the soft ripple shade tints the sand');
  } finally { terrain.dispose(); }
});

test('the ripples end before the final basin and stay off where no course position exists', () => {
  assert.equal(duneSandRippleLook(9000, 'high'), 1);
  assert.equal(duneSandRippleLook(9861, 'high'), 0);
  assert.equal(duneSandRippleLook(NaN, 'high'), 0);
});
