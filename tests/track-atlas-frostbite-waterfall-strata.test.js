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

test('strata stay in the same opaque terrain draws and leave Low unmodified',()=>{
  const stage=createFrostbiteRaceScene(new THREE.Scene());
  const terrains=[];
  stage.group.traverse(mesh=>{if(mesh.name==='canyon-terrain')terrains.push(mesh);});
  const waterfalls=terrains.filter(mesh=>mesh.geometry.userData.waterfallFirstVertex!==undefined);
  const unmarked=terrains.find(mesh=>!waterfalls.includes(mesh));
  assert.ok(waterfalls.length);
  const normal=unmarked.material;
  stage.update(3470,'low');
  assert.ok(waterfalls.every(mesh=>mesh.material===normal&&mesh.parent.children.length===1));
  stage.update(3470,'high');
  const material=waterfalls[0].material;
  assert.ok(waterfalls.every(mesh=>mesh.material===material&&!mesh.material.transparent&&mesh.material.depthWrite));
  assert.match(material.customProgramCacheKey(),/frostbite-waterfall-strata/);
  assert.equal(material.map,null);
  assert.equal(unmarked.material,normal);
  const shader={vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader,uniforms:{}};
  material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader,/fwidth\(curtainFlow\)/,'filter the continuous field before measuring the seam');
  assert.match(shader.fragmentShader,/diffuseColor\.rgb/);
  assert.doesNotMatch(shader.fragmentShader,/texture\(|\bdiscard\s*;/);
  assert.match(shader.vertexShader,/atlasCurtainPoint = position/,'absolute position keeps the field locked on course motion');
  let dispose=0;
  material.addEventListener('dispose',()=>dispose++);
  stage.update(3470,'medium');
  assert.equal(waterfalls[0].material,material);
  stage.update(3470,'low');
  assert.ok(waterfalls.every(mesh=>mesh.material===normal));
  stage.dispose();
  assert.equal(dispose,1,'the inactive high-quality material is still released');
});
