import assert from 'node:assert/strict';
import test from 'node:test';
import {Group} from 'three';
import {makeWorldTourHero, placeWorldTourLandmarks} from '../src/world-tour-landmark-placement.js';

test('Taipei temple approach wing has a finite-detail-only static finish in the existing brick batch',()=>{
  const entry={kind:'temple',at:5150,side:-1,offset:75,scale:1.25};
  const temple=makeWorldTourHero('taipei',entry,true,{});
  const group=new Group().add(temple), brick=temple.children.find(o=>o.material?.color?.getHexString()==='aa503b');
  assert.equal(brick.geometry.index.count,180);
  const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
    fragmentShader:'#include <common>\n#include <color_fragment>'};
  const place=enabled=>placeWorldTourLandmarks(group,'taipei',o=>{o.rotation.y=0;},0,enabled);
  place(false);
  brick.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.atlasTaipeiTempleWing,undefined,'Low retains the original compile path with no extra program');
  const stockCompile=brick.material.onBeforeCompile, stockKey=brick.material.customProgramCacheKey();
  place(true);
  brick.material.onBeforeCompile(shader);
  const strength=shader.uniforms.atlasTaipeiTempleWing;
  assert.ok(strength,'the existing brick material owns the approach-wall finish');
  assert.equal(strength.value,1);
  assert.match(shader.vertexShader,/position\.x\s*\+\s*19\./);
  assert.match(shader.vertexShader,/normal\.x/);
  assert.match(shader.fragmentShader,/smoothstep/);
  assert.doesNotMatch(shader.fragmentShader,/sampler|\btime\b|totalEmissiveRadiance/);
  const positions=brick.geometry.attributes.position.array.slice(), indices=brick.geometry.index.array.slice();
  const originalMaterial=brick.material;
  for(const [enabled,expected] of [[true,1],[false,0],[true,1]]){
    place(enabled);
    const version=brick.material.version;
    place(enabled);
    assert.equal(brick.material.version,version,'unchanged quality never invalidates a shader');
    if(!enabled){
      assert.equal(brick.material.onBeforeCompile,stockCompile);
      assert.equal(brick.material.customProgramCacheKey(),stockKey);
    }
    assert.equal(strength.value,expected);
    assert.equal(brick.material,originalMaterial);
    assert.deepEqual(brick.geometry.attributes.position.array,positions);
    assert.deepEqual(brick.geometry.index.array,indices);
  }
  assert.equal(temple.children.filter(x=>x.material?.customProgramCacheKey().startsWith('taipei-temple-ceramic')).length,1);
});
