import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3,Matrix4,MeshStandardMaterial,Vector3 } from 'three';
import { createCosmicDockingRail } from '../src/cosmic-docking-rail.ts';
import { trackFrame } from '../src/track-paths.ts';

test('the open deck gets reusable external supports without entering its road or flight windows',()=>{
  const mat=new MeshStandardMaterial();
  const name='Cosmic open deck service spine';
  const a=createCosmicDockingRail(5640,5760,false,mat),b=createCosmicDockingRail(5760,5880,false,mat);
  try{
    const first=a?.getObjectByName(name),next=b?.getObjectByName(name);
    assert.ok(first?.isInstancedMesh && next?.isInstancedMesh);
    assert.equal(a.children.length,1);
    assert.equal(first.geometry,next.geometry);
    assert.ok(first.count>1 && first.count<=4);
    assert.equal(createCosmicDockingRail(5640,5760,true,mat),null);
    assert.equal(createCosmicDockingRail(7290,7670,false,mat),null);
    assert.equal(createCosmicDockingRail(5640,5760,false,mat,false),null,'Endless stays unchanged');
    const positions=first.geometry.attributes.position,m=new Matrix4();
    for (let i=0;i<first.count;i++) {
      first.getMatrixAt(i,m);
      const station=first.userData.stationMetres[i];
      const f=trackFrame('cosmic',station,true), p=new Vector3(f.point.x,f.point.y,f.point.z);
      let connects=0;
      for(let j=0;j<positions.count;j++){
        const delta=new Vector3().fromBufferAttribute(positions,j).applyMatrix4(m).sub(p);
        const lateral=-delta.dot(new Vector3(...f.right)),height=delta.dot(new Vector3(...f.up));
        if(lateral<12)connects++;
        assert.ok(lateral>10.75 && (lateral>16 || height < -1.12),
          'attachment touches the underside, never the drivable deck');
        assert.ok(height<3);
      }
      assert.ok(connects,'each support has a cantilever joined under the road edge');
    }
    assert.ok(new Box3().setFromObject(first).getSize(new Vector3()).length()>0);
    assert.ok(first.geometry.hasAttribute('color'));
    assert.ok(first.userData.stationMetres.every(s=>!next.userData.stationMetres.includes(s)));
  }finally{
    a?.children.forEach(o=>o.dispose());
    b?.children.forEach(o=>o.dispose());
    mat.dispose();
  }
});
