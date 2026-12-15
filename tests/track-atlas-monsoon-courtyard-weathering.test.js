import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib } from 'three';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';

test('wet stone patina stays on the two authored courtyard structures and switches off live at Low',()=>{
  const main=createMonsoonRuinsChunk({from:5040,to:5400,quality:'high'});
  const other=createMonsoonRuinsChunk({from:5600,to:5880,quality:'high'});
  try{
    const banks=main.group.children.filter(o=>o.name==='monsoon-jungle-river-valley-terrain');
    const stone=banks.find(m=>m.geometry.userData.courtyardAshlar);
    const stairs=banks.find(m=>m.geometry.userData.courtyardStairs);
    const paint=stone.geometry.getAttribute('monsoonCourtyardWeathering');
    assert.ok(paint?.normalized && paint.array instanceof Uint8Array);
    assert.equal(paint.count,stone.geometry.getAttribute('position').count);
    const ranges=stone.geometry.userData.courtyardAshlar;
    for(let i=0;i<paint.count;i++){
      const site=ranges.find(r=>i>=r.firstVertex&&i<r.firstVertex+r.vertices);
      const v=site?i-site.firstVertex:-1;
      const nearFoot=site?.station===5184||site?.station===5229;
      const foot=nearFoot&&v%20<16&&v%4<2;
      const expected=nearFoot?(foot?236:245):site?255:0;
      assert.equal(paint.array[i],expected);
    }
    const stairMask=stairs.geometry.getAttribute('monsoonCourtyardWeathering');
    const steps=stairs.geometry.userData.courtyardStairs;
    assert.ok(stairMask.normalized && steps.length>0);
    for(let i=0;i<stairMask.count;i++){
      const block=steps.find(r=>i>=r.firstVertex&&i<r.firstVertex+r.vertices);
      const v=block?i-block.firstVertex:-1;
      const treadContact=!!block&&v<20*block.treadCount&&(v%20===12||v%20===13);
      assert.equal(stairMask.array[i],treadContact?148:block?v<20*block.treadCount?224:250:0);
    }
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
