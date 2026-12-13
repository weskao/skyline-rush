import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, ShaderLib } from 'three';
import { createFrostbiteRaceScene } from '../src/frostbite-race-scene.ts';

test('sentinel ice keeps one opaque shared material and disables the static facet finish on Low', () => {
  const race = createFrostbiteRaceScene(new Scene());
  try {
    const names = ['crystal-sentinel-outpost', 'crystal-sentinels', 'crystal-sentinel-upper'];
    const meshes = names.map(name => race.group.getObjectByName(name).children[0]);
    const material = meshes[0].material;
    const geometries = meshes.map(({ geometry }) => geometry);
    assert.ok(meshes.every(m => m.material === material));
    assert.ok(material.depthWrite && !material.transparent);
    assert.equal(material.map,null);
    const shader = {
      uniforms: {},
      vertexShader: ShaderLib.standard.vertexShader,
      fragmentShader: ShaderLib.standard.fragmentShader,
    };
    race.update(1050,'low');
    material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.sentinelFacetFinish?.value,0,'Low uses the stock facet material');
    assert.match(shader.vertexShader,/sentinelFacetPosition = position/,'the facet is anchored to the authored mesh before camera rebasing');
    for (const [tier,time,reduced,value] of [
      ['high',0,false,1],['high',12,true,1],['medium',12,false,1],['low',27,true,0],['medium',36,true,1],
    ]) {
      race.update(1050,tier,time,reduced);
      assert.equal(shader.uniforms.sentinelFacetFinish.value,value);
      assert.ok(meshes.every((m,i) => m.geometry === geometries[i] && m.material === material));
    }
  } finally { race.dispose(); }
});
