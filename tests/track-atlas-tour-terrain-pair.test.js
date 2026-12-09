import test from 'node:test';
import assert from 'node:assert/strict';
import { DoubleSide } from 'three';
import { createSceneryKit, SCENERY_CHUNK_METRES } from '../src/world-tour-scenery.js';

test('Alpine and Coastal pack each streamed terrain pair into one opaque draw without changing any positions or colors',()=>{
  const kit=createSceneryKit();
  try{
    const shared=[];
    for(const id of ['alpine','coastal']) for(const [chunk,low] of [[9,false],[13,true],[44,false]]){
      const a=kit.terrain(id,chunk,low,true);
      const b=kit.terrain(id,chunk,low,true,null,true);
      assert.equal(a.children.length,2,'independent native exports still have both banks');
      assert.equal(b.children.length,1,'runtime packs both banks in one draw');
      const merged=b.children[0], v=merged.geometry.getAttribute('position'), normals=merged.geometry.getAttribute('normal');
      const color=merged.geometry.getAttribute('color'), ix=merged.geometry.index;
      const {material}=merged;shared.push(material);
      assert.equal(material.side,DoubleSide);
      assert.ok(material.depthTest&&material.depthWrite&&!material.transparent&&material.vertexColors);
      assert.equal(material.color.getHex(),0xffffff);
      let offset=0, face=0;
      for(const bank of a.children){
        const geom=bank.geometry, p=geom.getAttribute('position'), n=geom.getAttribute('normal'), c=geom.getAttribute('color');
        const k=bank.material.color;
        for(let i=0;i<p.count;i++){
          for(let axis=0;axis<3;axis++){
            assert.equal(v.getComponent(offset+i,axis),p.getComponent(i,axis));
            assert.equal(normals.getComponent(offset+i,axis),n.getComponent(i,axis));
            assert.ok(Math.abs(color.getComponent(offset+i,axis)-c.getComponent(i,axis)*[k.r,k.g,k.b][axis])<.000001);
          }
        }
        for(let i=0;i<geom.index.count;i++)assert.equal(ix.getX(face+i),geom.index.getX(i)+offset);
        offset+=p.count;face+=geom.index.count;geom.dispose();
      }
      assert.equal(v.count,offset);
      assert.equal(ix.count,face);
      assert.ok(merged.userData.ownGeometry,'chunk eviction must release the combined geometry');
      merged.geometry.dispose();
    }
    assert.equal(new Set(shared).size,1,'all sections reuse the same material');
    const last=kit.terrain('coastal',Math.ceil(10000/SCENERY_CHUNK_METRES),true,false,null,true);
    assert.equal(last.children.length,0);
  }finally{kit.dispose();}
});

test('Tokyo and Cosmic keep their own native material and geometry path',()=>{
  const kit=createSceneryKit();
  try{
    for(const id of ['tokyo','cosmic']){
      const a=kit.terrain(id,12,false,true), b=kit.terrain(id,12,false,true,null,true);
      assert.equal(a.children.length,b.children.length);
      for(const root of [a,b])root.traverse(m=>{if(m.userData.ownGeometry)m.geometry.dispose();});
    }
  }finally{kit.dispose();}
});
