import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, MeshStandardMaterial, Mesh, Matrix4 } from 'three';
import { poolStaticChunks, releaseStaticPool } from '../src/world-tour-batching.ts';

test('a Taipei streaming step preserves unchanged neighbouring GPU instance buffers and releases only changed buckets',()=>{
  const layer=new Group(), geometry=new BoxGeometry(), material=new MeshStandardMaterial();
  const chunks=Array.from({length:5},(_,index)=>{
    const chunk=new Group();chunk.userData.chunkIndex=index;
    const mesh=new Mesh(geometry,material);mesh.position.set(index*17,0,-index*120);
    chunk.add(mesh);layer.add(chunk);
    return chunk;
  });
  let old=poolStaticChunks(layer,chunks.slice(0,4),null,2,true), next;
  try{
    assert.equal(old.children.length,2);
    const pick=new Matrix4();
    const stable=old.children.find(n=>(n.getMatrixAt(0,pick),pick.elements[12]===34));
    const changed=old.children.find(n=>n!==stable);
    assert.ok(stable&&changed);
    let stableDisposed=0,changedDisposed=0;
    stable.addEventListener('dispose',()=>stableDisposed++);
    changed.addEventListener('dispose',()=>changedDisposed++);
    const version=stable.instanceMatrix.version;
    chunks[0].removeFromParent();
    layer.position.set(10,0,200);
    next=poolStaticChunks(layer,chunks.slice(1),old,2,true);
    assert.equal(old.parent,null);
    assert.equal(next.children.length,1);
    assert.ok(next.children[0]===stable,'unchanged pairs reuse the same GPU buffer');
    assert.equal(stable.instanceMatrix.version,version,'no redundant instance data upload');
    assert.equal(stableDisposed,0);
    assert.equal(changedDisposed,1);
    assert.ok(chunks[0].children[0].visible&&chunks[1].children[0].visible&&chunks[4].children[0].visible);
    assert.ok(!chunks[2].children[0].visible&&!chunks[3].children[0].visible);
    releaseStaticPool(next);
    next=null;
    assert.equal(stableDisposed,1);
    assert.ok(chunks.every(chunk=>chunk.children[0].visible));
  }finally{
    if(next)releaseStaticPool(next);
    else if(old.parent)releaseStaticPool(old);
    geometry.dispose();material.dispose();
  }
});
