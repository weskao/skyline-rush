import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib } from 'three';
import { coastalScrubGeometry } from '../src/coastal-bay-scrub.ts';
import { createSceneryKit, SCENERY_CHUNK_METRES } from '../src/world-tour-scenery.js';

test('the sheltered bay path stays on the original opaque bank, joining the shore across streamed chunks',()=>{
  const kit=createSceneryKit();
  const chunk=Math.ceil(7200/SCENERY_CHUNK_METRES);
  const bank=(i,low=false,finite=true)=>kit.terrain('coastal',i,low,true,null,true,finite);
  const [left,right,endless,low,other]=[bank(chunk-1),bank(chunk),bank(chunk,false,false),bank(chunk,true),bank(22)];
  try{
    const a=left.children[0],b=right.children[0], plain=endless.children[0], attr=a.geometry.getAttribute('coastalPathSite');
    assert.equal(left.children.length,1);
    assert.ok(attr,'the paired bay bank carries station/lateral coordinates for the sand path');
    assert.equal(a.material,b.material);
    assert.equal(a.material.transparent,false);
    assert.equal(a.material.map,null);
    const original=plain.geometry.index.count;
    assert.deepEqual(b.geometry.index.array.slice(0,original),plain.geometry.index.array);
    const marram=coastalScrubGeometry(chunk*SCENERY_CHUNK_METRES,(chunk+1)*SCENERY_CHUNK_METRES).points.length/3;
    assert.equal(b.geometry.userData.coastalBayBluff.startIndex,original+marram,'the bluff follows the bank and its one-triangle marram blades');
    for(const key of ['position','normal','color'])assert.deepEqual(b.geometry.attributes[key].array.slice(0,plain.geometry.attributes[key].array.length),plain.geometry.attributes[key].array);
    assert.equal(attr.count,a.geometry.attributes.position.count);
    const next=b.geometry.getAttribute('coastalPathSite'), rows=plain.geometry.attributes.position.count/8;
    for(let side=0;side<2;side++)for(let ring=0;ring<4;ring++){
      const index=side*rows*4+(rows-1)*4+ring, first=side*rows*4+ring;
      assert.equal(attr.getX(index),next.getX(first));
      assert.equal(attr.getY(index),next.getY(first));
      assert.equal(Math.sign(attr.getY(index)),side===0?-1:1);
    }
    for(const group of [endless,low,other])assert.equal(group.children[0].geometry.getAttribute('coastalPathSite'),undefined);
    const shaders={...ShaderLib.standard,uniforms:{}};
    a.material.onBeforeCompile(shaders,undefined);
    assert.match(shaders.fragmentShader,/coastalPathFade/);
    assert.match(shaders.fragmentShader,/fwidth\(footOffset\)/);
  }finally{
    for(const group of [left,right,endless,low,other]) for(const mesh of group.children)mesh.geometry.dispose();
    kit.dispose();
  }
});
