import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, MeshStandardMaterial, Mesh, Matrix4 } from 'three';
import { poolStaticChunks, releaseStaticPool, taipeiOpeningPoolBucket } from '../src/world-tour-batching.ts';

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

test('high Taipei widens the opening pool without affecting later blocks or source triangles',async()=>{
  const { Scene,InstancedMesh }=await import('three');
  const { createWorldTourScene }=await import('../src/world-tour-scene.js');
  const { RACE_TRACKS }=await import('../src/game.js');
  for(const station of [30,3225,8830]){
    const scene=new Scene(),tour=createWorldTourScene(scene);
    try{
      tour.update('taipei',station,'high',RACE_TRACKS.taipei.sections,0,true);
      const layer=scene.getObjectByName('Distance-anchored continuous scenery');
      const chunks=layer.children.filter(o=>Number.isInteger(o.userData.chunkIndex));
      const active=layer.getObjectByName('World Tour shared draw batches');
      const counts=()=>{
        let calls=0,triangles=0;
        layer.traverseVisible(o=>{
          if(!o.isMesh)return;
          calls++;
          triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*
            (o instanceof InstancedMesh?o.count:1);
        });
        return {calls,triangles};
      };
      const actual=counts();
      active.visible=false;
      active.userData.sources.forEach(o=>{o.visible=true;});
      // Compare bucket widths with the same spatial culling policy.
      const baseline=poolStaticChunks(layer,chunks,null,2,60,true);
      try{
        const previous=counts();
        assert.equal(actual.triangles,previous.triangles,'do not change source geometry or static detail');
        if(station===30)assert.ok(actual.calls<previous.calls,'opening straight shares more source draws');
        else assert.equal(actual.calls,previous.calls,'later narrow camera culling keeps the original pair grouping');
      }finally{
        releaseStaticPool(baseline);
        active.userData.sources.forEach(o=>{o.visible=false;});
        active.visible=true;
      }
    }finally{tour.dispose();}
  }
});

test('opening-only bucket sizing preserves a later unchanged pair when an opening chunk streams out',()=>{
  const layer=new Group(),geometry=new BoxGeometry(),material=new MeshStandardMaterial();
  const chunks=Array.from({length:8},(_,i)=>{
    const group=new Group();group.userData.chunkIndex=i;
    const mesh=new Mesh(geometry,material);mesh.position.set(i*10,0,0);
    group.add(mesh);layer.add(group);return group;
  });
  let pool=poolStaticChunks(layer,chunks,null,taipeiOpeningPoolBucket,true);
  try{
    const pick=new Matrix4();
    const stable=pool.children.find(n=>(n.getMatrixAt(0,pick),pick.elements[12]===60));
    assert.ok(stable);
    const version=stable.instanceMatrix.version;
    chunks[0].removeFromParent();
    pool=poolStaticChunks(layer,chunks.slice(1),pool,taipeiOpeningPoolBucket,true);
    assert.ok(pool.children.includes(stable),'later pair still owns the same GPU buffer');
    assert.equal(stable.instanceMatrix.version,version);
  }finally{
    releaseStaticPool(pool);
    geometry.dispose();material.dispose();
  }
});
