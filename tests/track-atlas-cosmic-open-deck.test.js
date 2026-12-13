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

test('open deck service modules cover the usable spans without crossing the protected gap',()=>{
  const material=new MeshStandardMaterial(), stages=[];
  const name='Cosmic open deck service spine';
  try{
    const sites=[];
    for(let from=5520;from<8520;from+=120){
      const stage=createCosmicDockingRail(from,from+120,false,material);
      if(!stage)continue;
      const batch=stage.getObjectByName(name);
      assert.ok(batch?.isInstancedMesh);
      assert.equal(stage.children.length,1);
      assert.ok(batch.count<=3);
      stages.push(batch);
      sites.push(...batch.userData.stationMetres);
    }
    assert.equal(sites.length,48,'fill only the three identified open-deck service stretches');
    assert.deepEqual(sites,[...new Set(sites)]);
    for(const [a,b] of [[6150,6480],[7050,7250],[8275,8520]]){
      assert.ok(sites.some(s=>s>=a&&s<b));
    }
    for(const x of [5536,6119,6480,7010,7760,8237])assert.ok(sites.includes(x),'preserve authored supports');
    assert.ok(sites.every(s=>s>=5536&&s<8520&&!(s>=7250&&s<7700)));
    assert.equal(new Set(stages.map(s=>s.geometry)).size,1);
    const point=new Vector3(), center=new Vector3(), forward=new Vector3(), side=new Vector3(), up=new Vector3(), matrix=new Matrix4();
    for(const batch of stages)for(const [i,s] of batch.userData.stationMetres.entries()){
      if(![[6150,6480],[7050,7250],[8275,8520]].some(([a,b])=>s>=a&&s<b))continue;
      const main=trackFrame('cosmic',s,true), vertices=batch.geometry.getAttribute('position');
      center.set(main.point.x,main.point.y,main.point.z);forward.fromArray(main.forward);
      batch.getMatrixAt(i,matrix);
      for(let j=0;j<vertices.count;j++){
        point.fromBufferAttribute(vertices,j).applyMatrix4(matrix).sub(center);
        const local=trackFrame('cosmic',s+point.dot(forward),true);
        point.add(center).sub(side.set(local.point.x,local.point.y,local.point.z));
        const lateral=-point.dot(side.fromArray(local.right)),height=point.dot(up.fromArray(local.up));
        assert.ok(lateral>10.4&&(lateral>13||height<-1),`new support at ${s} stays out of the sloped drive surface`);
      }
    }
  }finally{stages.forEach(o=>o.dispose());material.dispose();}
});
