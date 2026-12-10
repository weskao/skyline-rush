import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {makeLandmark} from '../src/world-tour-landmarks.js';
import {placeWorldTourLandmarks} from '../src/world-tour-landmark-placement.js';
import {mergeStaticMeshes} from '../src/world-tour-batching.ts';

function compile(material){
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <emissivemap_fragment>'};
  material.onBeforeCompile(shader,{});
  return shader;
}
test('gate wash shares existing stone and mortar materials and switches off for unchanged detail tiers',()=>{
  const root=makeLandmark('gate'), group=new Group();
  root.userData.entry={kind:'gate',at:2070,side:1,offset:71,scale:1.12};
  group.add(root);
  const stone=root.getObjectByName('taipei-gate-portal').material;
  const mortar=root.getObjectByName('atlas-masonry').material;
  const roof=root.getObjectByName('taipei-gate-roof').material;
  const stoneShader=compile(stone),mortarShader=compile(mortar),roofShader=compile(roof);
  assert.ok(stoneShader.uniforms.taipeiUplight);
  assert.equal(stoneShader.uniforms.taipeiUplight,mortarShader.uniforms.taipeiUplight);
  assert.equal(roofShader.uniforms.taipeiUplight,undefined);
  assert.equal(stoneShader.uniforms.taipeiUplight.value,0);
  const transform=(finite)=>placeWorldTourLandmarks(group,'taipei',()=>{},0,finite);
  transform(true);
  assert.ok(stoneShader.uniforms.taipeiUplight.value>.15);
  const matrix=root.position.toArray();
  transform(false);
  assert.equal(stoneShader.uniforms.taipeiUplight.value,0);
  assert.deepEqual(root.position.toArray(),matrix);
  assert.match(stoneShader.fragmentShader,/totalEmissiveRadiance\s*\+=/);
  assert.match(stoneShader.vertexShader,/vTaipeiGateLocal = position/);
  assert.ok(stone.depthWrite&&mortar.depthWrite&&!stone.transparent&&!mortar.transparent);
  assert.ok(!stone.map&&!mortar.map);
  mergeStaticMeshes(root);
  assert.ok(root.children.some(o=>o.material===stone));
  assert.ok(root.children.some(o=>o.material===mortar));
  assert.ok(new Set(root.children.map(o=>o.material)).size<=6,'preserve the gate material slots');
});
