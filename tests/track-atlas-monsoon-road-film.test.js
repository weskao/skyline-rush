import assert from 'node:assert/strict';
import test from 'node:test';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';

const get=c=>c.group.getObjectByName('monsoon-course-mud-road');
const makeShader=()=>({vertexShader:'#include <uv_vertex>', fragmentShader:
 '#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <emissivemap_fragment>',uniforms:{}});

test('monsoon rain film shares the ground mesh, phase and live low-quality fallback',()=>{
  const a=createMonsoonRuinsChunk({from:9400,to:9537,quality:'medium'});
  const b=createMonsoonRuinsChunk({from:9537,to:9680,quality:'medium'});
  try{
    const road=get(a), across=get(b),uv=road.geometry.getAttribute('uv'), next=across.geometry.getAttribute('uv');
    assert.ok(uv && next && road.material.depthWrite && !road.material.transparent);
    assert.equal(uv.getY(uv.count-1),next.getY(1),'the wet pattern must not jump across chunks');
    assert.equal(a.group.children.filter(n=>n.name==='monsoon-course-mud-road').length,1);
    const on=makeShader(), off=makeShader(), back=makeShader();
    const fixed=road.geometry, key=road.material.customProgramCacheKey();
    road.material.onBeforeCompile(on);
    assert.match(on.fragmentShader,/monsoonWetFilm/);
    assert.match(on.fragmentShader,/monsoonRoadEdge\s*=\s*min\(vMonsoonRoadUV.x,\s*1\.0-vMonsoonRoadUV.x\)/);
    assert.match(on.fragmentShader,/fwidth\(monsoonRoadEdge\)/);
    assert.match(on.fragmentShader,/diffuseColor.rgb = mix\(diffuseColor.rgb,.*monsoonEdgePaint/);
    assert.doesNotMatch(on.fragmentShader,/discard|texture\(/);
    assert.equal(uv.getX(0),0);
    assert.equal(uv.getX(1),1);
    assert.equal(road.geometry.index.count,Math.ceil((9537-9400)/7)*6);
    assert.match(on.fragmentShader,/roughnessFactor = mix/);
    assert.match(on.fragmentShader,/totalEmissiveRadiance \+= .*monsoonWetFilm/);
    a.update(14,false,'low');
    assert.equal(road.geometry,fixed);
    assert.notEqual(road.material.customProgramCacheKey(),key);
    road.material.onBeforeCompile(off);
    assert.doesNotMatch(off.fragmentShader,/monsoonWetFilm|monsoonEdgePaint/);
    a.update(15,true,'medium');
    road.material.onBeforeCompile(back);
    assert.equal(back.fragmentShader,on.fragmentShader,'reduced movement leaves the fixed lighting appearance');
  }finally{a.dispose();b.dispose();}
});

test('wet road keeps the broad damp film but reserves its sharp sheen for broken runoff bands',()=>{
  const chunk=createMonsoonRuinsChunk({from:6200,to:6370,quality:'high'});
  try{
    const mat=get(chunk).material, shader=makeShader();
    mat.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/float monsoonRunnels = smoothstep\([^;]*monsoonSpread/);
    assert.match(shader.fragmentShader,/roughnessFactor = mix\([^;]*monsoonWetFilm[^;]*monsoonRunnels/);
    assert.match(shader.fragmentShader,/totalEmissiveRadiance \+= [^;]*monsoonWetFilm[^;]*monsoonRunnels/);
    assert.doesNotMatch(shader.fragmentShader,/uniform\s+sampler2D|\bdiscard\b/);
  }finally{chunk.dispose();}
});


test('wet Monsoon road turns the old warm base into slate before preserving the shoulder paint',()=>{
  const chunk=createMonsoonRuinsChunk({from:600,to:840,quality:'high'});
  try{
    const road=get(chunk), oldMaterial=road.material, fixedGeometry=road.geometry;
    const slate=makeShader();
    oldMaterial.onBeforeCompile(slate);
    const shader=slate.fragmentShader, base=shader.indexOf('float monsoonMineralBase');
    const aggregate=shader.indexOf('vec3 monsoonSlateAggregate');
    const hue=shader.indexOf('mix(diffuseColor.rgb,monsoonSlateAggregate');
    const paint=shader.indexOf('float monsoonEdgePaint');
    assert.ok(base>=0&&base<aggregate&&aggregate<hue&&hue<paint,'only the exposed road bed is retinted');
    assert.match(shader,/monsoonSlateAggregate[^;]*monsoonWetFilm/);
    assert.match(shader,/float monsoonMineralBase = dot\(diffuseColor\.rgb,\s*vec3/);
    assert.doesNotMatch(shader,/sampler2D|\bdiscard\b/);
    chunk.update(21,true,'low');
    const stock=makeShader();
    road.material.onBeforeCompile(stock);
    assert.equal(road.material,oldMaterial);
    assert.equal(road.geometry,fixedGeometry);
    assert.doesNotMatch(stock.fragmentShader,/monsoonMineralBase|monsoonSlateAggregate/);
  }finally{chunk.dispose();}
});
