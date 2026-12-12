import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Mesh, MeshStandardMaterial, Vector3, Quaternion, Raycaster } from 'three';
import { createCosmicStationShell } from '../src/cosmic-station-shell.ts';
import { trackFrame } from '../src/track-paths.ts';

test('the finite detailed Cosmic frontage has stepped roof volumes with the same terrain anchors and opaque batch',()=>{
  const material=new MeshStandardMaterial({vertexColors:true});
  const shell=(from,to,low=false,finite=true)=>createCosmicStationShell(from,to,low,material,finite)?.children[0];
  const scale=(mesh,i)=>{
    const q=new Matrix4(),at=new Vector3(),s=new Vector3();
    mesh.getMatrixAt(i,q);q.decompose(at,new Quaternion(),s);
    return {at:at.toArray(),height:s.y,span:s.z,across:s.x};
  };
  const near=shell(1200,1320), tail=shell(1320,1440),far=shell(1560,1680), initial=shell(360,480);
  const middle=shell(1680,1800), descending=shell(1920,2040), off=shell(2520,2640);
  const low=shell(1560,1680,true),endless=shell(1560,1680,false,false);
  try {
    assert.ok(near?.isInstancedMesh && tail?.isInstancedMesh && low?.isInstancedMesh && endless?.isInstancedMesh);
    for(const m of [tail,far,middle,descending,initial,off,low,endless])assert.equal(m.geometry,near.geometry,'extend the original roof mesh');
    const heights=Array.from({length:near.count},(_,i)=>scale(near,i).height);
    assert.ok(Math.max(...heights)-Math.min(...heights)>=.25,'vary the profile beyond a single long flat roof');
    assert.ok(heights.every(h=>h>.78&&h<1.22));
    for(const span of [far,middle,descending]){
      const heights=Array.from({length:span.count},(_,i)=>scale(span,i).height);
      assert.ok(Math.max(...heights)-Math.min(...heights)>=.12,'the rest of the debris-weave roof continues stepping');
      assert.ok(heights.every(h=>h>.86&&h<1.24),'varied heights stay within the existing station design envelope');
    }
    for(const m of [initial,off,low,endless])for(let i=0;i<m.count;i++)assert.ok(Math.abs(scale(m,i).height-1)<.0001);
    for(let i=0;i<near.count;i++){
      const p=scale(near,i);
      assert.ok(Math.abs(p.across-1)<.0001&&p.span>5&&p.span<20);
    }
    assert.ok(near.material.depthWrite&&!near.material.transparent);
    const ray=new Raycaster(), at=new Vector3(), up=new Vector3(), right=new Vector3(), direction=new Vector3();
    const slab=new Mesh(near.geometry,near.material), fromByChamber=[[far,1560],[middle,1680],[descending,1920]];
    ray.far=26;
    for(const [span,from] of fromByChamber){
      for(let i=0;i<span.count;i++){
        span.getMatrixAt(i,slab.matrixWorld);
        for(let s=from;s<=from+120;s+=4){
          const frame=trackFrame('cosmic',s,true);
          up.fromArray(frame.up);right.fromArray(frame.right);
          direction.copy(up).negate();
          for(let lane=-14;lane<=14;lane+=4){
            at.set(frame.point.x,frame.point.y,frame.point.z).addScaledVector(right,lane).addScaledVector(up,25);
            ray.set(at,direction);
            assert.equal(ray.intersectObject(slab).length,0,'higher roof must not cross a roadway or flight lane');
          }
        }
      }
    }

  } finally {for(const m of [near,tail,far,middle,descending,initial,off,low,endless])m?.dispose();material.dispose();}
});
