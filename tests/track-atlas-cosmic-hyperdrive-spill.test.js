import assert from 'node:assert/strict';
import test from 'node:test';
import { createCosmicHyperdriveMaterial, createCosmicHyperdriveShell } from '../src/cosmic-hyperdrive-shell.ts';

test('hyperdrive spill uses the existing wall UVs without a new lamp or material',()=>{
  const material=createCosmicHyperdriveMaterial();
  const high=createCosmicHyperdriveShell(5160,5280,5060,5500,material);
  const low=createCosmicHyperdriveShell(5160,5280,5060,5500,material,false);
  try {
    const shader={vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>'};
    material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/cosmicWallSpill/);
    assert.match(shader.fragmentShader,/vCosmicPanel\.x\s*>\s*\.5/);
    assert.match(shader.fragmentShader,/totalEmissiveRadiance\s*\+=\s*cosmicWallSpill/);
    assert.equal(material.transparent,false);
    assert.equal(material.emissiveMap,null);
    assert.equal(high.material,low.material);
    assert.deepEqual(high.geometry.index.array,low.geometry.index.array);
    assert.deepEqual(high.geometry.attributes.position.array,low.geometry.attributes.position.array);
    assert.ok(high.geometry.attributes.uv.array.some(x=>x>0));
    assert.ok(low.geometry.attributes.uv.array.every(x=>x===0));
  } finally { high.geometry.dispose(); low.geometry.dispose(); material.dispose(); }
});
