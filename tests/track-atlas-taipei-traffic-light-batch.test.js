import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Matrix3, Vector3 } from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { roadObstacles } from '../src/world-tour-scene.js';

test('Taipei’s opaque static traffic signal can share one mesh without changing any of its shapes or colors',()=>{
  const kit=createSceneryKit(), point=new Vector3();
  let disposed=false;
  try{
    const stock=kit.build('taipei','traffic-light',1,false);
    const baked=kit.build('taipei','traffic-light',1,true);
    const repeated=kit.build('taipei','traffic-light',1.4,true);
    assert.ok(stock.children.length>1);
    assert.equal(baked.children.length,1);
    const merged=baked.children[0], data=merged.geometry.attributes;
    assert.equal(repeated.children[0].geometry,merged.geometry);
    assert.equal(repeated.children[0].material,merged.material);
    assert.ok(merged.material.vertexColors&&merged.material.depthWrite&&!merged.material.transparent);
    assert.equal(merged.geometry.index.count,stock.children.reduce((n,mesh)=>n+mesh.geometry.index.count,0));
    let index=0, triangleIndex=0;
    const normalMatrix=new Matrix3(), transformedNormal=new Vector3(), packedNormal=new Vector3();
    for(const item of stock.children){
      item.updateMatrix();
      const src=item.geometry.attributes.position, norm=item.geometry.attributes.normal, color=item.material.color;
      const originalIndex=item.geometry.index;
      for(let i=0;i<originalIndex.count;i++,triangleIndex++){
        assert.equal(merged.geometry.index.getX(triangleIndex),index+originalIndex.getX(i));
      }
      normalMatrix.getNormalMatrix(item.matrix);
      assert.equal(item.material.roughness,merged.material.roughness);
      assert.equal(item.material.metalness,merged.material.metalness);
      for(let i=0;i<src.count;i++,index++){
        point.fromBufferAttribute(src,i).applyMatrix4(item.matrix);
        assert.ok(point.distanceTo(new Vector3().fromBufferAttribute(data.position,index))<.00001);
        transformedNormal.fromBufferAttribute(norm,i).applyNormalMatrix(normalMatrix);
        packedNormal.fromBufferAttribute(data.normal,index);
        assert.ok(transformedNormal.distanceTo(packedNormal)<.00001);
        assert.ok(Math.abs(data.color.getX(index)-color.r)<.00001);
        assert.ok(Math.abs(data.color.getY(index)-color.g)<.00001);
        assert.ok(Math.abs(data.color.getZ(index)-color.b)<.00001);
      }
    }
    assert.equal(index,data.position.count);
    const before=new Box3().setFromObject(stock,true), after=new Box3().setFromObject(baked,true);
    assert.ok(before.min.distanceTo(after.min)<.00001&&before.max.distanceTo(after.max)<.00001);
    assert.equal(roadObstacles('taipei').length,41);
    let disposeCount=0;
    merged.geometry.addEventListener('dispose',()=>disposeCount++);
    kit.dispose();disposed=true;
    assert.equal(disposeCount,1,'scenery kit owns and releases baked geometry');
  }finally{if(!disposed)kit.dispose();}
});
