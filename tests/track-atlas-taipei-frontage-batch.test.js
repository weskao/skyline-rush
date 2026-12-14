import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Vector3 } from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { roadObstacles } from '../src/world-tour-scene.js';
import { useAuthoredStaticProp } from '../src/world-tour-detail-plan.js';

test('Taipei stock shops and arcades share each intact storefront as two opaque cached draws while the windows preserve emission',()=>{
  const kit=createSceneryKit(),dst=new Vector3(),src=new Vector3(),disposals=[];
  try{
    for(const kind of ['shop','arcade']){
      const before=kit.build('taipei',kind,1,false);
      const candidate=kit.build('taipei',kind,1,true);
      const second=kit.build('taipei',kind,.85,true);
      assert.ok(before.children.length>10);
      const panes=before.children.filter(node=>node.material.emissive.getHex()!==0);
      const shells=before.children.filter(node=>!panes.includes(node));
      assert.ok(panes.length>0 && panes.every(node=>node.material===panes[0].material));
      assert.equal(candidate.children.length,2,`${kind} retains its emissive pane batch`);
      const {geometry,material}=candidate.children[0], lit=candidate.children[1];
      assert.equal(lit.material,panes[0].material);
      assert.ok(lit.material.emissiveIntensity>0);
      assert.equal(lit.geometry.index.count,panes.reduce((n,node)=>n+node.geometry.index.count,0));
      assert.equal(lit.geometry,second.children[1].geometry);
      const windowBefore=new Box3(), windowAfter=new Box3().setFromObject(lit,true);
      for(const pane of panes)windowBefore.expandByObject(pane,true);
      assert.ok(windowBefore.min.distanceTo(windowAfter.min)<1e-6);
      assert.ok(windowBefore.max.distanceTo(windowAfter.max)<1e-6);
      assert.equal(second.children[0].geometry,geometry);
      assert.equal(second.children[0].material,material);
      assert.ok(material.vertexColors&&material.depthWrite&&!material.transparent);
      const attr=geometry.attributes;
      let base=0,index=0;
      for(const old of shells){
        old.updateMatrix();
        assert.equal(old.material.roughness,material.roughness);
        assert.equal(old.material.metalness,material.metalness);
        const p=old.geometry.attributes.position,n=old.geometry.attributes.normal,c=old.material.color;
        for(let i=0;i<old.geometry.index.count;i++)assert.equal(geometry.index.getX(index++),base+old.geometry.index.getX(i));
        for(let i=0;i<p.count;i++,base++){
          src.fromBufferAttribute(p,i).applyMatrix4(old.matrix);
          assert.ok(src.distanceTo(dst.fromBufferAttribute(attr.position,base))<1e-6);
          // The source shapes are unrotated boxes whose axial normals are
          // invariant under each part's positive non-uniform scale.
          assert.ok(src.fromBufferAttribute(n,i).distanceTo(dst.fromBufferAttribute(attr.normal,base))<1e-6);
          assert.ok(dst.fromBufferAttribute(attr.color,base).distanceTo(src.set(c.r,c.g,c.b))<1e-6);
        }
      }
      assert.equal(base,attr.position.count);
      assert.equal(index,geometry.index.count);
      const firstBounds=new Box3().setFromObject(before,true), secondBounds=new Box3().setFromObject(candidate,true);
      assert.ok(firstBounds.min.distanceTo(secondBounds.min)<1e-6);
      assert.ok(firstBounds.max.distanceTo(secondBounds.max)<1e-6);
      const releases={count:0};disposals.push(releases);
      geometry.addEventListener('dispose',()=>releases.count++);
      lit.geometry.addEventListener('dispose',()=>releases.count++);
    }
    assert.equal(roadObstacles('taipei').length,41);
  }finally{kit.dispose();}
  assert.deepEqual(disposals.map(x=>x.count),[2,2]);
});

test('only non-solid Taipei finite medium/high storefronts use the baked façade',()=>{
  for(const kind of ['shop','arcade']){
    const item={kind,distance:2402};
    const noCollision=()=>[], collision=()=>[{}];
    assert.equal(useAuthoredStaticProp('taipei',item,'medium',true,noCollision),true);
    assert.equal(useAuthoredStaticProp('taipei',item,'high',true,noCollision),true);
    assert.equal(useAuthoredStaticProp('taipei',item,'high',true,collision),false);
    assert.equal(useAuthoredStaticProp('taipei',item,'low',true,noCollision),false);
    assert.equal(useAuthoredStaticProp('taipei',item,'high',false,noCollision),false);
    assert.equal(useAuthoredStaticProp('tokyo',item,'high',true,noCollision),false);
  }
});
