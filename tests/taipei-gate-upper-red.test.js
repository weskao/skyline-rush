import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,ShaderLib} from 'three';
import {makeWorldTourHero,placeWorldTourLandmarks} from '../src/world-tour-landmark-placement.js';

test('a matte finish belongs only to the six existing approach-side upper gate triangles',()=>{
  const hero=makeWorldTourHero('taipei',{kind:'gate',at:2070,side:1,offset:71,scale:1.12},true,{});
  const covered=hero.children.filter(mesh=>mesh.material.customProgramCacheKey().includes('taipei-gate-upper-red'));
  assert.equal(covered.length,1,'only the existing upper red material should receive the finish');
  const [{material,geometry}]=covered;
  assert.equal(material.color.getHexString(),'aa503b');
  assert.equal(material.map,null);
  assert.equal(material.emissive.getHexString(),'000000');
  assert.ok(material.depthWrite&&!material.transparent);
  assert.equal(geometry.index.count,252);
  const {index,attributes:{position,normal}}=geometry;
  const starts=[];
  for(let i=0;i<index.count;i+=3){
    const flags=[0,1,2].map(j=>index.getX(i+j)).map(v=>normal.getX(v)>.999&&Math.abs(position.getX(v)-18.5)<.005);
    assert.ok(flags.every(x=>x===flags[0]));
    if(flags[0])starts.push(i);
  }
  assert.deepEqual(starts,[0,3,180,183,216,219]);
  const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader};
  material.onBeforeCompile(shader,null);
  assert.match(shader.vertexShader,/normal\.x > \.999 && abs\(position\.x-18\.5\)<\.005/);
  assert.match(shader.fragmentShader,/diffuseColor\.rgb \*=[^;]+gateEave/);
  assert.doesNotMatch(shader.fragmentShader,/totalEmissiveRadiance\s*\+=/);
  assert.equal(shader.uniforms.taipeiGateUpperRed,hero.userData.gateUpperRedStrength);
  const group=new Group();group.add(hero);
  const strength=shader.uniforms.taipeiGateUpperRed;
  assert.equal(strength.value,0);
  placeWorldTourLandmarks(group,'taipei',()=>{},1930,true);assert.equal(strength.value,1);
  placeWorldTourLandmarks(group,'taipei',()=>{},1930,false);assert.equal(strength.value,0);
});
