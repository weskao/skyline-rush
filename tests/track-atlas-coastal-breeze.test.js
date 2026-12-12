import test from 'node:test';
import assert from 'node:assert/strict';
import {createSceneryKit} from '../src/world-tour-scenery.js';

test('only the exposed dune blade tips participate in the shared coastal breeze',()=>{
  const kit=createSceneryKit(),other=createSceneryKit(),chunk=66;
  const variants=[kit.terrain('coastal',chunk,false,true,null,true,true),
    kit.terrain('coastal',chunk,false,true,null,true,false),kit.terrain('coastal',chunk,true,true,null,true,true)];
  try{
    const [bank,stock,low]=variants.map(g=>g.children[0]);
    const geometry=bank.geometry, sites=geometry.getAttribute('coastalPathSite');
    const start=stock.geometry.getAttribute('position').count;
    const bladeVertices=geometry.userData.coastalScrubStations.length*3*7*3;
    assert.equal(variants[0].children.length,1);
    for(let i=0;i<sites.count;i++){
      const bend=i>=start && i<start+bladeVertices && (i-start)%3===2;
      assert.equal(sites.getX(i)<0,bend,'only the exposed tip of every blade can sway');
    }
    assert.equal(low.geometry.getAttribute('coastalPathSite'),undefined);
    const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>',uniforms:{}};
    bank.material.onBeforeCompile(shader,null);
    kit.coastalBreeze.value=1.25;
    assert.equal(shader.uniforms.coastalBreeze.value,1.25);
    assert.equal(other.coastalBreeze.value,0);
    kit.coastalBreeze.value=0;
    assert.equal(shader.uniforms.coastalBreeze.value,0);
  }finally{
    for(const g of variants)for(const m of g.children)m.geometry.dispose();
    kit.dispose();other.dispose();
  }
});
