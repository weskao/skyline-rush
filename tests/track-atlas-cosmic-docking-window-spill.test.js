import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MeshStandardMaterial } from 'three';
import { createCosmicDockingGates } from '../src/cosmic-docking-gates.ts';

test('the existing warm docking windows reveal recesses only on the forward exterior', () => {
  const material = new MeshStandardMaterial();
  try {
    const bay = createCosmicDockingGates(9400,9700,material);
    const low = createCosmicDockingGates(9400,9700,material,false);
    const shader = {vertexShader: '#include <common>\n#include <begin_vertex>',
      fragmentShader: '#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>'};
    bay.material.onBeforeCompile(shader, undefined);
    assert.match(shader.fragmentShader, /dockWindowSpillFace[^;]*abs\(vDockingLocal.z-26\.5\)/);
    assert.match(shader.fragmentShader, /dockWindowSpill[^;]*dockWindowSpillFace/);
    assert.match(shader.fragmentShader, /dockWindowCenters\s*=\s*vec2\(30\.2,\s*37(?:\.0)?\)/);
    assert.match(shader.fragmentShader, /diffuseColor.rgb[^;]*dockWindowSpill/);
    const lowShader = { vertexShader: '', fragmentShader: '#include <color_fragment>' };
    low.material.onBeforeCompile(lowShader, undefined);
    assert.doesNotMatch(lowShader.fragmentShader, /dockWindowSpill/);
    assert.equal(bay.material.map, null);
    assert.equal(bay.material.transparent, false);
    assert.equal(bay.geometry.groups.length, 0);
    bay.dispose();
    low.dispose();
  } finally { material.dispose(); }
});
