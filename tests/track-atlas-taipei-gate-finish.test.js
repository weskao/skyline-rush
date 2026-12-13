import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeLandmark } from '../src/world-tour-landmarks.js';

test('the gate roof adds a finite-quality tile finish to the original shared sweep without a texture', () => {
  const gate=makeLandmark('gate');
  try {
    const roofs=gate.children.filter(child=>child.name==='taipei-gate-roof');
    assert.equal(roofs.length,2);
    assert.equal(roofs[0].geometry,roofs[1].geometry);
    assert.equal(roofs[0].material,roofs[1].material);
    const material=roofs[0].material, version=material.version;
    assert.equal(material.map,null);
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
    material.onBeforeCompile(shader,undefined);
    const finish=shader.uniforms.taipeiGateRoofDetail;
    assert.equal(finish?.value,0,'the standard and Low gate remains untextured');
    assert.match(shader.vertexShader,/vTaipeiGateTileUV = uv/);
    assert.match(shader.fragmentShader,/fwidth\(tileGrid\)/);
    assert.match(shader.fragmentShader,/diffuseColor\.rgb[^;]*taipeiGateRoofDetail/);
    gate.userData.gateUplight(true);
    assert.equal(finish.value,1);
    gate.userData.gateUplight(false);
    assert.equal(finish.value,0);
    assert.equal(material.version,version,'quality switching does not recompile the material');
  }finally{for(const material of new Set(gate.children.map(o=>o.material)))material?.dispose();}
});
