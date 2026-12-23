import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MeshStandardMaterial } from 'three';
import { setAtlasRoadSurface } from '../src/track-atlas-surface.ts';
import { ROAD_UV_METRES, ROAD_UV_PERIOD } from '../src/geometry.ts';

function compile(material) {
  const shader = {uniforms: {}, vertexShader: '#include <uv_vertex>',
    fragmentShader: '#include <color_fragment>\n#include <roughnessmap_fragment>'};
  material.onBeforeCompile(shader, undefined);
  return shader;
}

test('Canyon uses static filtered aggregate and shoulder deposits in the existing finite asphalt pass', () => {
  const mat = new MeshStandardMaterial();
  try {
    setAtlasRoadSurface(mat, 'canyon', 'high', 4);
    const shader = compile(mat);
    const wear = shader.uniforms.atlasRoadTireWear;
    assert.ok(wear.value > 0);
    const block = shader.fragmentShader.split('if (atlasRoadTireWear > 0.) {')[1]
      ?.split('if (atlasRoadDustClock>=0.')[0] ?? '';
    assert.match(block, /canyonAggregateAA[^;]*fwidth\(canyonAggregateCell\)/);
    assert.match(block, /canyonAggregate[^;]*atlasGrain/);
    assert.match(block, /diffuseColor.rgb[^;]*canyonAggregate[\s\S]+diffuseColor.rgb[^;]*canyonShoulder/);
    assert.doesNotMatch(block, /atlasRoadDustClock/);
    const version = mat.version;
    setAtlasRoadSurface(mat, 'canyon', 'medium', 0);
    assert.ok(wear.value > 0);
    for (const track of ['cosmic', 'aurora', 'dune-weathered-pavement']) {
      setAtlasRoadSurface(mat, track, 'high');
      assert.equal(wear.value, 0);
      assert.equal(mat.version, version);
    }
    setAtlasRoadSurface(mat, 'canyon', 'low');
    assert.doesNotMatch(compile(mat).fragmentShader, /canyonAggregate/);
    setAtlasRoadSurface(mat, '', 'high');
    assert.doesNotMatch(compile(mat).fragmentShader, /canyonAggregate/);
    assert.equal(mat.map, null);
    assert.equal(mat.transparent, false);
  } finally {
    mat.dispose();
  }
});

test('the Canyon road cracks in patches that survive the streaming rebase and fade before a pixel', () => {
  const mat = new MeshStandardMaterial();
  setAtlasRoadSurface(mat, 'canyon', 'high', 4);
  const text = compile(mat).fragmentShader;
  const cells = Number(text.match(/canyonCrackCell = vAtlasRoadUV\*(\d+)\./)?.[1]);
  assert.ok(cells > 0, 'the road has cracks');
  const samples = [...text.matchAll(/canyonNoise\(canyonCrackCell(?:\*([\d.]+))?,(\d+)\.\)/g)];
  assert.ok(samples.length >= 3);
  for (const [, scale = '1', period] of samples)
    assert.equal(Math.round(cells * Number(scale) * ROAD_UV_PERIOD / ROAD_UV_METRES), Number(period));
  assert.match(text, /canyonCrackPatch = [^;]*canyonCrackPixel/);
  mat.dispose();
});

// Contour lines of smooth noise widen wherever the noise is flat, so the first cracks read as marble veins.
test('the Canyon cracks are thin borders between broken plates, not contours of a noise field', () => {
  const mat = new MeshStandardMaterial();
  setAtlasRoadSurface(mat, 'canyon', 'high', 4);
  const text = compile(mat).fragmentShader;
  const block = text.split('canyonCrackCell = ')[1].split('diffuseColor.rgb *=')[0];
  const [, period] = block.match(/canyonPlateBorder\([^;]*,(\d+)\.\)/) ?? [];
  const cells = Number(text.match(/canyonCrackCell = vAtlasRoadUV\*(\d+)\./)[1]);
  assert.equal(Number(period), cells * ROAD_UV_PERIOD / ROAD_UV_METRES, 'the plates repeat on the rebase');
  assert.doesNotMatch(block, /abs\(canyonCrackField/);
  const plate = ROAD_UV_METRES / cells, width = Number(block.match(/canyonCrackWidth = ([\d.]+)/)?.[1]) * plate;
  assert.ok(plate <= .8, `plates are ${plate} m across`);
  assert.ok(width <= .02, `a crack is ${width} m to each side of its line`);
  mat.dispose();
});
