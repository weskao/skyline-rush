import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFrostbiteRaceScene } from '../src/frostbite-race-scene.ts';
import { FROSTBITE_SPAN } from '../src/courses/frostbite-race.ts';

test('race chasm vapour moves inside existing off-road sheets, while Low and reduced motion keep the original still fog',()=>{
  const race=createFrostbiteRaceScene(new THREE.Scene()),station=(FROSTBITE_SPAN.from+FROSTBITE_SPAN.to)/2;
  const mist=race.group.getObjectByName('chasm-mist'),sheets=mist.children;
  try{
    assert.equal(sheets.length,6);
    const geometry=sheets[0].geometry,material=sheets[0].material;
    assert.ok(sheets.every(o=>o.geometry===geometry&&o.material===material));
    assert.ok(material.transparent&&material.depthTest&&!material.depthWrite);
    assert.equal(material.side, THREE.DoubleSide);
    assert.equal(material.forceSinglePass, true, "flat sheets need only one draw each without changing mesh sorting");
    const p = geometry.getAttribute("position");
    assert.ok(Array.from({ length:p.count }, (_,i) => Math.abs(p.getY(i))).every(y => y < 1e-5));
    assert.equal(material.map,null);
    const layout=sheets.map(o=>o.position.clone());
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>'};
    material.onBeforeCompile(shader,{});
    assert.match(shader.fragmentShader,/atlasFrostVapour/);
    const phase=shader.uniforms.atlasFrostMistTime,flow=shader.uniforms.atlasFrostMistFlow;
    race.update(station,'high',1,false);
    assert.equal(flow.value,1);
    assert.equal(phase.value,1);
    race.update(station,'medium',5.517,false);
    assert.ok(phase.value>=5.48 && phase.value<5.518);
    assert.ok(sheets.every((o,i)=>o.position.equals(layout[i])));
    race.update(station,'high',9,true);
    assert.equal(flow.value,0);
    assert.equal(phase.value,0);
    race.update(station,'low',13,false);
    assert.equal(flow.value,0);
    assert.equal(phase.value,0);
    race.update(station,'high',Infinity,false);
    assert.equal(phase.value,0);
  }finally{race.dispose();}
});
