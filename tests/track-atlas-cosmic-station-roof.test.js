import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, MeshStandardMaterial, Vector3, Quaternion } from 'three';
import { createCosmicStationShell } from '../src/cosmic-station-shell.ts';

test('the finite detailed Cosmic frontage has stepped roof volumes with the same terrain anchors and opaque batch',()=>{
  const material=new MeshStandardMaterial({vertexColors:true});
  const shell=(from,to,low=false,finite=true)=>createCosmicStationShell(from,to,low,material,finite)?.children[0];
  const scale=(mesh,i)=>{
    const q=new Matrix4(),at=new Vector3(),s=new Vector3();
    mesh.getMatrixAt(i,q);q.decompose(at,new Quaternion(),s);
    return {at:at.toArray(),height:s.y,span:s.z,across:s.x};
  };
  const near=shell(1200,1320), tail=shell(1320,1440),far=shell(1560,1680), initial=shell(360,480);
  const low=shell(1320,1440,true),endless=shell(1320,1440,false,false);
  try {
    assert.ok(near?.isInstancedMesh && tail?.isInstancedMesh && low?.isInstancedMesh && endless?.isInstancedMesh);
    for(const m of [tail,far,initial,low,endless])assert.equal(m.geometry,near.geometry,'extend the original roof mesh');
    const heights=Array.from({length:near.count},(_,i)=>scale(near,i).height);
    assert.ok(Math.max(...heights)-Math.min(...heights)>=.25,'vary the profile beyond a single long flat roof');
    assert.ok(heights.every(h=>h>.78&&h<1.22));
    for(const m of [far,initial,low,endless])for(let i=0;i<m.count;i++)assert.ok(Math.abs(scale(m,i).height-1)<.0001);
    for(let i=0;i<near.count;i++){
      const p=scale(near,i);
      assert.ok(Math.abs(p.across-1)<.0001&&p.span>5&&p.span<20);
    }
    assert.ok(near.material.depthWrite&&!near.material.transparent);
  } finally {for(const m of [near,tail,far,initial,low,endless])m?.dispose();material.dispose();}
});
