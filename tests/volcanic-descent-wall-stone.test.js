import assert from 'node:assert/strict';
import test from 'node:test';
import {createVolcanicCrownChunk} from '../src/courses/volcanic-crown-scene.ts';

test('only the existing Volcanic descent wall gains cached dry basalt strata in detailed tiers',()=>{
  const chunk=createVolcanicCrownChunk('ground-8',1,'low');
  try{
    const wall=chunk.group.getObjectByName('left-terrain'), right=chunk.group.getObjectByName('right-terrain');
    const g=wall.geometry, {descentWallStart:start,descentWallEnd:end}=g.userData;
    const stock=wall.material, rightStock=right.material, children=chunk.group.children.length;
    const position=g.attributes.position.array.slice(), index=g.index.array.slice();
    assert.equal(g.attributes.atlasVolcanicDescentFace,undefined,'cold Low stays stock');
    chunk.update(30,true,true,'high');
    const shaded=wall.material, mask=g.attributes.atlasVolcanicDescentFace;
    assert.ok(mask,'existing descent wall triangles can opt into the local strata');
    assert.equal(mask.normalized,true);
    assert.equal(end-start,126);
    assert.ok(mask.array.every((value,i)=>value===(i>=start&&i<end?255:0)));
    assert.notEqual(shaded,stock);
    assert.equal(right.material,rightStock);
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>'};
    shaded.onBeforeCompile(shader);
    assert.match(shader.vertexShader,/atlasVolcanicDescentFace/);
    assert.match(shader.fragmentShader,/fwidth/);
    assert.doesNotMatch(shader.fragmentShader,/sampler|emissive|uTime/);
    assert.equal(chunk.group.children.length,children);
    assert.deepEqual(g.attributes.position.array,position);
    assert.deepEqual(g.index.array,index);
    chunk.update(35,false,true,'low');
    assert.equal(wall.material,stock);
    chunk.update(40,false,true,'medium');
    assert.equal(wall.material,shaded,'geometry/material are re-used across tiers');
    let stockDisposal=0,shadeDisposal=0;
    stock.addEventListener('dispose',()=>stockDisposal++);
    shaded.addEventListener('dispose',()=>shadeDisposal++);
    chunk.dispose();
    assert.equal(stockDisposal,1);assert.equal(shadeDisposal,1);
  }finally{chunk.dispose();}
  const gap=createVolcanicCrownChunk('ground-7',1,'high');
  try{
    assert.equal(gap.group.getObjectByName('left-terrain').geometry.attributes.atlasVolcanicDescentFace,undefined);
  }finally{gap.dispose();}
});

test('the runtime medium scaffold does not allocate hidden crater-wall detail in a cold Low race',async()=>{
  const {Scene}=await import('three');
  const {createVolcanicCrownRaceScene}=await import('../src/volcanic-crown-race-scene.ts');
  const race=createVolcanicCrownRaceScene(new Scene());
  try{
    const chunk=race.group.getObjectByName('volcanic-ground-8-1');
    const wall=chunk.getObjectByName('left-terrain');
    const stock=wall.material;
    assert.equal(wall.geometry.attributes.atlasVolcanicDescentFace,undefined,'medium scaffold has not yet selected an actual detail tier');
    race.update(13150,0,true,'low');
    assert.equal(wall.geometry.attributes.atlasVolcanicDescentFace,undefined);
    assert.equal(wall.material,stock);
    race.update(13150,0,true,'medium');
    assert.ok(wall.geometry.attributes.atlasVolcanicDescentFace);
    assert.notEqual(wall.material,stock);
  }finally{race.dispose();}
});
