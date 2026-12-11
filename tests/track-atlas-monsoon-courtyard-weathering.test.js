import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib } from 'three';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';

test('wet stone patina is confined to existing courtyard stones and switches off live at Low',()=>{
  const main=createMonsoonRuinsChunk({from:5040,to:5400,quality:'high'});
  const other=createMonsoonRuinsChunk({from:5600,to:5880,quality:'high'});
  try{
    const banks=main.group.children.filter(o=>o.name==='monsoon-jungle-river-valley-terrain');
    const stone=banks.find(m=>m.geometry.userData.courtyardAshlar);
    const plain=banks.find(m=>!m.geometry.userData.courtyardAshlar);
    const paint=stone.geometry.getAttribute('monsoonCourtyardWeathering');
    assert.ok(paint?.normalized && paint.array instanceof Uint8Array);
    assert.equal(paint.count,stone.geometry.getAttribute('position').count);
    const ranges=stone.geometry.userData.courtyardAshlar;
    for(let i=0;i<paint.count;i++){
      const inside=ranges.some(r=>i>=r.firstVertex&&i<r.firstVertex+r.vertices);
      assert.equal(paint.getX(i),inside?1:0);
    }
    assert.ok(plain.geometry.getAttribute('monsoonCourtyardWeathering').array.every(x=>x===0));
    const elsewhere=other.group.getObjectByName('monsoon-jungle-river-valley-terrain');
    assert.equal(elsewhere.geometry.getAttribute('monsoonCourtyardWeathering'),undefined);
    const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
    stone.material.onBeforeCompile(shader,undefined);
    assert.match(shader.fragmentShader,/if \(vMonsoonCourtyardWeathering > \.5\)/);
    assert.match(shader.fragmentShader,/courtyardMoss/);
    main.update(2,false,'high'); assert.equal(shader.uniforms.monsoonGroundMix.value,1);
    main.update(2,false,'low'); assert.equal(shader.uniforms.monsoonGroundMix.value,0);
    main.update(2,false,'medium'); assert.equal(shader.uniforms.monsoonGroundMix.value,1);
  }finally{main.dispose();other.dispose();}
});
