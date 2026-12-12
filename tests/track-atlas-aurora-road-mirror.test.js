import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial, ShaderLib } from 'three';
import { setAtlasRoadSurface } from '../src/track-atlas-surface.ts';

test('black ice reflects the same aurora clock as the lake without resetting the opaque PBR material', () => {
  const material = new MeshStandardMaterial();
  const stock = material.onBeforeCompile;
  try {
    assert.equal(setAtlasRoadSurface(material,'aurora','high',12,1520),true);
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    material.onBeforeCompile(shader);
    const clock=shader.uniforms.atlasAuroraRoadClock?.value;
    assert.ok(clock,'the road needs the shared visual clock and quality weight');
    assert.deepEqual(clock.toArray(),[12,1]);
    assert.match(shader.fragmentShader,/atlasLakeIceGlare\s*>\s*0\.[^]*?atlasAuroraCurtain\(/);
    assert.doesNotMatch(shader.fragmentShader,/sampler2D\s+atlasAuroraRoad/);
    assert.equal(material.transparent,false);
    const version=material.version;
    for (const [track,tier,seconds,origin,expected] of [
      ['aurora','high',0,1537,[0,1]],
      ['aurora','medium',9,1540,[9,.65]],
      ['aurora','medium',-1,1540,[0,0]],
      ['aurora','high',13,NaN,[0,0]],
      ['canyon','high',13,NaN,[0,0]],
    ]) {
      assert.equal(setAtlasRoadSurface(material,track,tier,seconds,origin),false);
      assert.deepEqual(clock.toArray(),expected);
      assert.equal(material.version,version);
    }
    assert.equal(setAtlasRoadSurface(material,'aurora','low',12,1100),true);
    assert.equal(material.onBeforeCompile,stock);
  } finally {material.dispose();}
});
