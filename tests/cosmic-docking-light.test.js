import assert from 'node:assert/strict';
import test from 'node:test';
import { MeshStandardMaterial, ShaderLib } from 'three';
import { createCosmicDockingGates } from '../src/cosmic-docking-gates.ts';

test('enclosed Cosmic docking lamps glow in the same batch; the simple gate stays unchanged', () => {
  const parent = new MeshStandardMaterial({ vertexColors: true, emissive: '#7d64ad', emissiveIntensity: .14 });
  const entry = createCosmicDockingGates(9600, 9720, parent);
  const runout = createCosmicDockingGates(10200, 10320, parent);
  const simple = createCosmicDockingGates(9600, 9720, parent, false);
  try {
    assert.equal(entry.count, 1);
    assert.equal(runout.count, 1);
    assert.equal(entry.geometry, runout.geometry);
    assert.notEqual(entry.material, parent);
    assert.equal(entry.material, runout.material);
    assert.equal(simple.material, parent);
    assert.equal(parent.emissiveIntensity, .14);
    const shader = {...ShaderLib.standard};
    entry.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader, /totalEmissiveRadiance\s*\+=\s*dockingLamp\s*\*/);
    assert.match(shader.fragmentShader, /vColor\.r\s*-\s*vColor\.b/);
    // The warm entrance rim is attached to existing front/back portal faces.
    assert.match(shader.vertexShader,/vDockingLocal\s*=\s*position/);
    assert.match(shader.fragmentShader,/dockingEndFace[^;]+abs\(vDockingLocal\.z\)/);
    assert.match(shader.fragmentShader,/totalEmissiveRadiance\s*\+=\s*dockingPortalTrim\s*\*/);
    assert.equal(entry.material.emissiveMap,null);
    let disposed = 0;
    entry.material.addEventListener('dispose', () => disposed++);
    parent.dispose();
    assert.equal(disposed, 1);
  } finally {
    entry.dispose();
    runout.dispose();
    simple.dispose();
  }
});
