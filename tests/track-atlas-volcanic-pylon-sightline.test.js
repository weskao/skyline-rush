import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Scene } from 'three';
import { createVolcanicCrownRaceScene } from '../src/volcanic-crown-race-scene.ts';
import { VOLCANIC_TRACK } from '../src/courses/volcanic-crown-race.ts';
import { shortcutPylons, SHORTCUT_TOLERANCE } from '../src/game.js';

test('passed Volcanic pylons clear the chase sightline without moving the camera or collision markers',()=>{
  const scene=new Scene(), race=createVolcanicCrownRaceScene(scene);
  try {
    const pylons=race.group.getObjectByName('shortcut-pylons'), g=pylons.geometry;
    const obstacles=VOLCANIC_TRACK.sections.filter(s=>s.type==='shortcut').flatMap(shortcutPylons);
    const s=g.getAttribute('volcanicPylonStation');
    assert.equal(s.count,obstacles.length);
    for(let i=0;i<s.count;i++)assert.ok(Math.abs(s.getX(i)-obstacles[i].distance)<.001);
    assert.equal(g.parameters.height,SHORTCUT_TOLERANCE*2,'keep the warning silhouette at full collision height');
    assert.equal(pylons.material.transparent,false);
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>'};
    pylons.material.onBeforeCompile(shader,undefined);
    const uniform=shader.uniforms.atlasVolcanicPylonPlayer;
    assert.match(shader.vertexShader,/atlasVolcanicPylonPlayer\s*-\s*volcanicPylonStation/);
    assert.match(shader.vertexShader,/passed\s*>\s*0\.\s*&&\s*passed\s*<\s*18\./);
    const m=new Matrix4();pylons.getMatrixAt(5,m);const old=[...m.elements], upload=pylons.instanceMatrix.version;
    race.update(2114.35,5,false,'medium');
    assert.equal(uniform.value,2114.35);
    race.update(2113,5,false,'low'); // reset or backing up still uses the real approach.
    assert.equal(uniform.value,2113);
    pylons.getMatrixAt(5,m);assert.deepEqual(m.elements,old);
    assert.equal(pylons.instanceMatrix.version,upload,'no instance uploads during the chase');
  }finally{race.dispose();}
});

test('measured courses use their authored pylons, not a duplicate legacy batch',async()=>{
  const {usesAuthoredShortcutPylons}=await import('../src/measured-course-scenes.ts');
  for(const id of ['volcanic-crown','stormline-megacity','monsoon-ruins','frostbite-canyon']){
    assert.equal(usesAuthoredShortcutPylons(id),true);
    assert.equal(usesAuthoredShortcutPylons(id,true),false);
  }
  for(const id of ['canyon','tokyo','spiral','dune-tempest','skyfall-archipelago'])assert.equal(usesAuthoredShortcutPylons(id),false);
});

test('fallback pylon batch skips authored tracks before any instance work but preserves classic warnings',async()=>{
  const {updateFallbackShortcutPylons}=await import('../src/shortcut-pylon-render.ts');
  const g=new BoxGeometry(), material=new MeshBasicMaterial();
  const mesh=new InstancedMesh(g,material,8), calls=[];
  const position=(...args)=>{calls.push(args);return [2,3,4];};
  const sections=[{type:'shortcut', from:100,to:500,x:-5,altitude:10}];
  try{
    const version=mesh.instanceMatrix.version;
    updateFallbackShortcutPylons(mesh,'volcanic-crown',false,sections,100,position);
    assert.equal(mesh.visible,false);
    assert.equal(mesh.instanceMatrix.version,version);
    assert.equal(calls.length,0);
    updateFallbackShortcutPylons(mesh,'canyon',false,sections,100,position);
    assert.equal(mesh.visible,true);
    assert.equal(mesh.instanceMatrix.version,version+1);
    assert.equal(calls.length,4);
    const m=new Matrix4();mesh.getMatrixAt(0,m);
    assert.deepEqual(m.elements.slice(12,15),[2,3,4]);
  }finally{mesh.dispose();g.dispose();material.dispose();}
});


test('the measured Volcanic pylon uses narrow amber warning collars instead of filling the skyline',()=>{
  const race=createVolcanicCrownRaceScene(new Scene());
  try{
    const pylon=race.group.getObjectByName('shortcut-pylons'), geometry=pylon.geometry,
      material=pylon.material, before=pylon.instanceMatrix.version;
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>'};
    material.onBeforeCompile(shader,undefined);
    assert.ok(shader.uniforms.atlasVolcanicPylonPaint);
    const mode=shader.uniforms.atlasVolcanicPylonPaint;
    assert.match(shader.vertexShader,/vAtlasPylonHeight =/);
    assert.match(shader.fragmentShader,/float atlasPylonCollar/);
    assert.match(shader.fragmentShader,/totalEmissiveRadiance \*=.*atlasPylonCollar/);
    assert.doesNotMatch(shader.fragmentShader,/sampler2D|\bdiscard\b/);
    race.update(1600,12,true,'medium');
    assert.equal(mode.value,1);
    race.update(1600,12,false,'low');
    assert.equal(mode.value,0);
    race.update(1600,12,false,'high');
    assert.equal(mode.value,1);
    assert.strictEqual(pylon.geometry,geometry);
    assert.strictEqual(pylon.material,material);
    assert.equal(pylon.instanceMatrix.version,before);
    assert.equal(race.group.children.filter(o=>o.name==='shortcut-pylons').length,1);
  }finally{race.dispose();}
});
