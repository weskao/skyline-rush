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

test('finite docking ribs follow the original lamp rows inside the opaque bay, not the runway or exterior', () => {
  const base = new MeshStandardMaterial();
  const surface = createCosmicDockingGates(9400,9700,base);
  const legacy = createCosmicDockingGates(9400,9700,base,false);
  const canvas = () => ({ vertexShader: '#include <common>\n#include <begin_vertex>',
    fragmentShader: '#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>' });
  try {
    const [enclosed,plain] = [canvas(),canvas()];
    surface.material.onBeforeCompile(enclosed, undefined);
    legacy.material.onBeforeCompile(plain, undefined);
    const shader = enclosed.fragmentShader;
    assert.match(shader, /dockingLampDistance\s*=\s*abs\(vec4\(vDockingLocal.z\) - vec4\(-19\.0, -6\.0, 6\.0, 19\.0\)\)/);
    assert.match(shader, /dockRibFace\s*=\s*dockInterior\s*\*\s*panelNear/);
    assert.match(shader, /dockRibMask[^;]+dockRibFace[^;]+dockingLampGap/);
    assert.match(shader, /diffuseColor.rgb[^;]*dockRibMask/);
    assert.match(shader, /totalEmissiveRadiance[^;]*dockRibHighlight/);
    assert.doesNotMatch(plain.fragmentShader, /dockRibMask/);
    assert.equal(surface.geometry.groups.length,0);
    assert.equal(surface.material.transparent,false);
    assert.equal(surface.material.map,null);
  } finally { surface.dispose(); legacy.dispose(); base.dispose(); }
});
