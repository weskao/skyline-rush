import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { createStormlineRaceScene } from '../src/stormline-megacity-race-scene.ts';

test('Stormline terminal markers reuse both original runout rails and keep a static, tier-gated finish',()=>{
  const city=createStormlineRaceScene(new Scene());
  try{
    const group=city.group.getObjectByName('road-runout');
    const rails=group.children.filter(o=>o.name==='road-runout-rail');
    assert.equal(rails.length,2);
    assert.equal(rails[0].material,rails[1].material);
    assert.ok(rails[0].material.depthWrite&&!rails[0].material.transparent);
    const deck=group.getObjectByName('road-runout-deck');
    const marks=group.getObjectByName('road-runout-marks');
    const compile=material=>{
      const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
        fragmentShader:'#include <common>\n#include <color_fragment>'};
      material.onBeforeCompile(shader);
      return shader;
    };
    const shader=compile(rails[0].material);
    assert.match(shader.vertexShader,/position\.z/);
    assert.match(shader.fragmentShader,/atlasStormlineTerminalInset/);
    assert.doesNotMatch(compile(deck.material).fragmentShader,/atlasStormlineTerminalInset/);
    assert.doesNotMatch(compile(marks.material).fragmentShader,/atlasStormlineTerminalInset/);
    assert.equal(shader.uniforms.atlasStormlineRunoutHalf.value,rails[0].geometry.parameters.depth/2);
    const opaqueParts=group.children.map(o=>o.geometry);
    city.update(14430,0,true,'high');
    assert.equal(shader.uniforms.atlasStormlineRunoutEnabled.value,1);
    city.update(14430,20,false,'medium');
    assert.equal(shader.uniforms.atlasStormlineRunoutEnabled.value,1);
    city.update(14430,30,true,'low');
    assert.equal(shader.uniforms.atlasStormlineRunoutEnabled.value,0);
    assert.deepEqual(group.children.map(o=>o.geometry),opaqueParts);
  }finally{city.dispose();}
});
