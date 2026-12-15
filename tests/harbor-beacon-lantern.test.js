import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { createCircuitScene } from '../src/circuit-scene.ts';
import { CIRCUIT_BEACON, circuitFrame } from '../src/circuit-track.ts';

test('Harbor lantern only styles the existing column without changing the roof or terrain budget', () => {
  const scene = new Scene();
  const circuit = createCircuitScene(scene);
  try {
    assert.equal(scene.getObjectByName('Harbor beacon'),undefined,'do not allocate unloaded Harbor scenery');
    const [beacon] = circuit.landmarks(), [column,roof] = beacon.children;
    const {point,right} = circuitFrame(CIRCUIT_BEACON.at);
    assert.deepEqual(beacon.position.toArray(),[point.x-right[0]*CIRCUIT_BEACON.offset,0,point.z-right[2]*CIRCUIT_BEACON.offset]);
    assert.deepEqual(beacon.scale.toArray(),Array(3).fill(CIRCUIT_BEACON.scale));
    assert.equal(beacon.children.length,2);
    assert.equal((column.geometry.index.count+roof.geometry.index.count)/3,72);
    assert.equal(column.material.map,null);
    assert.equal(column.material.color.getHexString(),'c6d9d5');
    assert.equal(roof.material.color.getHexString(),'ed9959');
    assert.notEqual(roof.material.customProgramCacheKey(),column.material.customProgramCacheKey());

    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>'};
    column.material.onBeforeCompile(shader);
    const strength=shader.uniforms.atlasHarborLantern;
    assert.equal(strength?.value,0,'cold Low keeps the original column');
    assert.match(shader.vertexShader,/vHarborLanternPosition=position/);
    assert.match(shader.fragmentShader,/smoothstep\(11\.8,12\.05,y\)/,'amber is confined to the lantern beneath the roof');
    assert.doesNotMatch(shader.fragmentShader,/sampler|\btime\b/,'no textures or moving beam');
    const geometry=column.geometry, material=column.material;
    for(const [quality,time,reduced,value] of [['medium',31,false,.72],['high',32,false,1],
      ['high',99,true,1],['low',100,true,0],['high',101,false,1],['low',102,false,0]]){
      circuit.update(2019,quality,time,reduced);
      assert.equal(strength.value,value);
      assert.equal(column.geometry,geometry);
      assert.equal(column.material,material);
    }
  } finally { circuit.dispose(); }
});
