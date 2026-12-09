import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, ShaderLib } from 'three';
import { createVolcanicCrownChunk } from '../src/courses/volcanic-crown-scene.ts';
import { createStormlineChunk } from '../src/courses/stormline-scenery.ts';
import { createFrostbiteRaceScene } from '../src/frostbite-race-scene.ts';

test('embers rise from the exact lava ribbon on one GPU clock with no position uploads', () => {
  const chunk = createVolcanicCrownChunk('ground-5',0,'medium');
  const embers = chunk.group.getObjectByName('volcanic-embers');
  const source = embers.geometry.getAttribute('position');
  const drift = embers.geometry.getAttribute('atlasEmberDrift');
  const shader={vertexShader:ShaderLib.points.vertexShader,fragmentShader:ShaderLib.points.fragmentShader,uniforms:{}};
  embers.material.onBeforeCompile(shader);
  assert.equal(source.count,14);
  assert.equal(drift.count,14);
  assert.match(shader.vertexShader,/atlasEmberClock/);
  assert.match(shader.vertexShader,/transformed\.y \+= emberClimb/);
  const initial = Array.from(source.array), version=source.version, clock=shader.uniforms.atlasEmberClock;
  chunk.update(1,false);
  assert.equal(clock.value,1);
  assert.equal(embers.geometry.getAttribute('position'),source);
  chunk.update(.29,false);
  assert.equal(clock.value,8/30);
  chunk.update(1,false);
  chunk.update(3,true);
  assert.equal(embers.visible,false);
  assert.equal(clock.value,1);
  chunk.update(0,false);
  assert.equal(clock.value,0);
  assert.equal(source.version,version);
  assert.deepEqual(Array.from(source.array),initial);
  chunk.dispose();
  const low = createVolcanicCrownChunk('ground-5',0,'low');
  assert.equal(low.group.getObjectByName('volcanic-embers'),undefined);
  low.dispose();
});

test('the wet road returns restrained lamp reflections using absolute-distance ribbon UV and no extra pass', () => {
  const sample = (_edge,s) => ({ point:[0,2,-s], up:[0,1,0], right:[1,0,0] });
  const make = (start,end,quality) => createStormlineChunk('night-start',start,end,sample,quality);
  const a=make(0,160,'medium'), b=make(160,320,'medium'), low=make(0,160,'low');
  for (const c of [a,b,low]) assert.equal(c.group.children.some(x=>x.name.includes('reflection')),false);
  const road=(c)=>c.group.getObjectByName('stormline:road:night-start');
  const [ra,rb,rl]=[a,b,low].map(road), uva=ra.geometry.getAttribute('uv'), uvb=rb.geometry.getAttribute('uv');
  assert.equal(uva.getY(uva.count-1),uvb.getY(0));
  assert.equal(rl.geometry.getAttribute('uv'),undefined);
  assert.equal(ra.material.customProgramCacheKey(), rb.material.customProgramCacheKey());
  assert.notEqual(ra.material.customProgramCacheKey(),rl.material.customProgramCacheKey());
  const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>'};
  ra.material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader,/atlasWetReflectedV/);
  assert.equal(shader.uniforms.atlasStreetDrainEnabled?.value,1);
  assert.match(shader.fragmentShader,/dot\(normal, normalize\(vViewPosition\)\)/);
  assert.equal(ra.geometry.index.count,rl.geometry.index.count);
  for (const c of [a,b,low]) c.dispose();
});

test('Frostbite uses static ice colour in the same road mesh with matching chunk boundary colour', () => {
  const f=createFrostbiteRaceScene(new Scene());
  const [a,b]=[0,600].map(s=>f.group.getObjectByName('frostbite-chunk-'+s).getObjectByName('race-road'));
  const c=a.geometry.getAttribute('color'), d=b.geometry.getAttribute('color');
  assert.equal(a.material,b.material);
  assert.equal(a.material.vertexColors,true);
  assert.equal(c.count,a.geometry.getAttribute('position').count);
  assert.notEqual(c.getZ(0),c.getZ(c.count-2), 'ice tone is layered rather than uniform');
  for (const k of ['getX','getY','getZ']){
    assert.equal(c[k](c.count-2),d[k](0));
    assert.equal(c[k](c.count-1),d[k](1));
  }
  assert.equal(a.geometry.index.count,100*6);
  f.dispose();
});
