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

test('the detailed right docking wing has opaque panel seams without altering lamps or the legacy layer',()=>{
  const base=new MeshStandardMaterial({vertexColors:true});
  const detailed=createCosmicDockingGates(9600,9720,base,true);
  const legacy=createCosmicDockingGates(9600,9720,base,false);
  try{
    const shader={...ShaderLib.standard}, old={...ShaderLib.standard};
    detailed.material.onBeforeCompile(shader); legacy.material.onBeforeCompile(old);
    assert.match(shader.fragmentShader,/dockHousingTile/,'closed service-wing panels need visible segmented cladding');
    assert.match(shader.fragmentShader,/abs\(dockFace\.z-26\.5\)/);
    assert.match(shader.fragmentShader,/dockHousingAA\s*=\s*fwidth\(dockHousingTile\)/);
    assert.match(shader.fragmentShader,/diffuseColor\.rgb\s*\*=\s*1\.\s*\+\s*dockCladding/);
    assert.match(shader.fragmentShader,/totalEmissiveRadiance\s*\+=\s*dockingLamp\s*\*/);
    assert.equal(old.fragmentShader,ShaderLib.standard.fragmentShader);
    assert.equal(detailed.material.transparent,false);
    assert.equal(detailed.material.depthWrite,true);
    assert.equal(detailed.material.map,null);
    assert.equal(detailed.geometry.groups.length,0);
  }finally{detailed.dispose();legacy.dispose();base.dispose();}
});

test('warm roof-lamp spill is restricted to the recessed ceiling of the finite dock',()=>{
  const base=new MeshStandardMaterial();
  const live=createCosmicDockingGates(9600,9700,base,true);
  const low=createCosmicDockingGates(9600,9700,base,false);
  try{
    const shader={vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>'};
    live.material.onBeforeCompile(shader);
    assert.equal(low.material,base);
    assert.equal(live.material.transparent,false);
    assert.match(shader.fragmentShader,/dockingLampDistance\s*=\s*abs\(vec4\(vDockingLocal\.z\)\s*-\s*vec4\(-19\.0,\s*-6\.0,\s*6\.0,\s*19\.0\)\)/);
    assert.match(shader.fragmentShader,/dockingCeilingPool\s*=\s*innerRoof\s*\*\s*dockInterior\s*\*\s*panelNear/);
    assert.match(shader.fragmentShader,/totalEmissiveRadiance\s*\+=\s*dockingCeilingPool\s*\*/);
  }finally{live.dispose();low.dispose();base.dispose();}
});
