import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFrostbiteRaceScene } from '../src/frostbite-race-scene.ts';
import { buildFrostbiteWaterfall } from '../src/courses/frostbite-waterfall.ts';

test('only the layered ice curtains and suspended teeth are marked for vertical frozen-water strata',()=>{
  const curtains=buildFrostbiteWaterfall(480,()=>0);
  let painted=0, plain=0;
  for(const geo of curtains.values()){
    const uv=geo.getAttribute('uv');
    assert.equal(uv.count,geo.getAttribute('position').count);
    for(let i=0;i<uv.count;i++){
      if(uv.getX(i)>1){
        assert.ok(uv.getX(i)>=2.65 && uv.getX(i)<=3);
        assert.ok(uv.getY(i)>=0 && uv.getY(i)<=1);
        painted++;
      } else {
        assert.equal(uv.getX(i),0,'stone and talus share the mesh but not the ice treatment');
        assert.equal(uv.getY(i),0);
        plain++;
      }
    }
    geo.dispose();
  }
  assert.ok(painted>600&&plain>250,'both ice and non-ice facets must be represented');
});

test('waterfall and the single shared slate tile stay opaque and leave Low unmodified',()=>{
  const stage=createFrostbiteRaceScene(new THREE.Scene());
  const terrains=[];
  stage.group.traverse(mesh=>{if(mesh.name==='canyon-terrain')terrains.push(mesh);});
  const waterfalls=terrains.filter(mesh=>mesh.geometry.userData.waterfallFirstVertex!==undefined);
  const [slate]=terrains.filter(mesh=>mesh.geometry.userData.waterfallSlateIndex!==undefined);
  const original=waterfalls.filter(mesh=>mesh!==slate);
  const unmarked=terrains.find(mesh=>mesh!==slate&&!waterfalls.includes(mesh)
    && mesh.geometry.userData.cliffTerraceStart===undefined && mesh.geometry.userData.hairpinWallIndex===undefined);
  assert.ok(slate && original.length && unmarked);
  const normal=unmarked.material, lowLimit=slate.geometry.userData.waterfallSlateIndex;
  try {
    stage.update(3470,'low');
    assert.ok(waterfalls.every(mesh=>mesh.material===normal&&mesh.parent.children.length===1));
    assert.equal(slate.material,normal);
    assert.equal(slate.geometry.drawRange.count,lowLimit);
    stage.update(3470,'high');
    const material=original[0].material, mixed=slate.material;
    assert.ok(original.every(mesh=>mesh.material===material));
    assert.deepEqual(terrains.filter(mesh=>mesh.material===mixed),[slate]);
    assert.match(material.customProgramCacheKey(),/frostbite-waterfall-strata/);
    assert.match(mixed.customProgramCacheKey(),/frostbite-waterfall-slate/);
    assert.equal(unmarked.material,normal);
    assert.equal(slate.geometry.drawRange.count,slate.geometry.index.count);
    const disposals=new Map();
    for(const [program,withSlate] of [[material,false],[mixed,true]]){
      assert.ok(!program.transparent&&program.depthWrite);
      assert.equal(program.map,null);
      const shader={vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader,uniforms:{}};
      program.onBeforeCompile(shader);
      assert.match(shader.fragmentShader,/fwidth\(curtainFlow\)/,'filter the continuous field before measuring the seam');
      assert.match(shader.fragmentShader,/diffuseColor\.rgb/);
      assert.doesNotMatch(shader.fragmentShader,/texture\(|\bdiscard\s*;/);
      assert.match(shader.vertexShader,/atlasCurtainPoint = position/,'absolute position keeps the field locked on course motion');
      assert.equal(/float slate =/.test(shader.fragmentShader),withSlate);
      disposals.set(program,0);
      program.addEventListener('dispose',()=>disposals.set(program,disposals.get(program)+1));
    }
    stage.update(3470,'medium');
    assert.ok(original.every(mesh=>mesh.material===material));
    assert.equal(slate.material,mixed);
    stage.update(3470,'low');
    assert.ok(waterfalls.every(mesh=>mesh.material===normal));
    assert.equal(slate.material,normal);
    assert.equal(slate.geometry.drawRange.count,lowLimit);
    stage.dispose();
    assert.deepEqual([...disposals.values()],[1,1],'release both inactive quality programs exactly once');
  } finally { stage.dispose(); }
});
