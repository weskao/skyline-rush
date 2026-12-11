import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial, ShaderLib } from 'three';
import { setAtlasRoadSurface } from '../src/track-atlas-surface.ts';

test('orbital deck finish uses the existing UV-anchored road material only at higher quality', () => {
  const material = new MeshStandardMaterial();
  const baseline = material.onBeforeCompile;
  const shader = () => ({ ...ShaderLib.standard, uniforms: {} });
  try {
    assert.equal(setAtlasRoadSurface(material, 'cosmic', 'medium'), true);
    const medium = shader();
    material.onBeforeCompile(medium);
    assert.match(medium.fragmentShader, /float orbitalPlateJoint/);
    assert.match(medium.fragmentShader, /orbitalPlateJoint.*plateFade/);
    assert.match(medium.fragmentShader, /roughnessFactor.*orbitalPlateGloss/);
    assert.ok(medium.uniforms.atlasOrbitalSheen.value > 0);
    const key = material.customProgramCacheKey();
    assert.equal(setAtlasRoadSurface(material, 'cosmic', 'high'), false);
    assert.equal(material.customProgramCacheKey(), key);
    assert.equal(setAtlasRoadSurface(material, 'taipei', 'high'), false);
    assert.equal(medium.uniforms.atlasOrbitalSheen.value, 0);
    assert.equal(setAtlasRoadSurface(material, 'cosmic', 'low'), true);
    assert.equal(material.onBeforeCompile, baseline);
  } finally {
    material.dispose();
  }
});
