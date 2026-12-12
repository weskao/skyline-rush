import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {createFrostbiteRaceScene} from '../src/frostbite-race-scene.ts';
import {FROSTBITE_TRACK,frostbiteFrame} from '../src/courses/frostbite-race.ts';

test('distant glacial shoulders use existing basin tiles and never submit their triangle tail on Low',()=>{
  const w=createFrostbiteRaceScene(new Scene()), bounds=[];
  const end=FROSTBITE_TRACK.length;
  const finish=frostbiteFrame(end);
  const route=[];
  for(let s=0;s<=end;s+=12)route.push(frostbiteFrame(s).point);
  for(let s=0;s<=900;s+=12)route.push({x:finish.point.x+finish.forward[0]*s,
    z:finish.point.z+finish.forward[2]*s});
  try{
    let vertices=0;
    w.group.traverse(mesh=>{
      const g=mesh.geometry,n=g?.userData.basinHorizonVertex;
      if(n==null)return;
      assert.equal(mesh.name,'canyon-terrain');
      assert.equal(mesh.parent.children.length,1);
      const positions=g.attributes.position;
      for(let i=n;i<positions.count;i++){
        let nearest=Infinity;
        for(const p of route)nearest=Math.min(nearest,Math.hypot(p.x-positions.getX(i),p.z-positions.getZ(i)));
        assert.ok(nearest>52,'off all original ground and finish corridors, including curved road');
        vertices++;
      }
      assert.ok(g.index.array.slice(g.userData.basinHorizonIndex).every(i=>i>=n));
      bounds.push({g,p:positions});
    });
    assert.ok(bounds.length>=3&&bounds.length<=8&&vertices>=360&&vertices<=550);
    w.update(13770,'low',0,false);
    for(const {g,p} of bounds){
      assert.ok(g.drawRange.count<=g.userData.basinHorizonIndex);
      assert.equal(g.attributes.position,p);
    }
    for(const quality of ['high','medium']){
      w.update(11000,quality,0,false);
      for(const {g} of bounds)assert.equal(g.drawRange.count,g.userData.basinHorizonIndex,
        'the offscreen ice horizon should not submit triangles in the early basin');
      w.update(13770,quality,0,false);
      for(const {g} of bounds)assert.equal(g.drawRange.count,g.index.count,
        'advancing within the same quality restores the near horizon');
      w.update(11000,quality,0,false);
      for(const {g} of bounds)assert.equal(g.drawRange.count,g.userData.basinHorizonIndex,
        'rewind or race retry must not keep the old triangle range');
    }
  }finally{w.dispose();}
});

test('FrontSide sees the near glacier face from the actual valley rather than its back wall',async()=>{
  const {Raycaster,Mesh,MeshBasicMaterial,Vector3}=await import('three');
  const {buildFrostbiteBasinHorizon}=await import('../src/courses/frostbite-basin-horizon.ts');
  const material=new MeshBasicMaterial(), geo=buildFrostbiteBasinHorizon(480,()=>0);
  const meshes=[...geo.values()].map(g=>new Mesh(g,material));
  try{
    for(const [station,side,limit] of [[13690,-1,100],[13980,1,92]]){
      const end=FROSTBITE_TRACK.length;
      const frame=frostbiteFrame(Math.min(station,end)), d=Math.max(0,station-end);
      const p=new Vector3(frame.point.x+frame.forward[0]*d,21,frame.point.z+frame.forward[2]*d);
      const lateral=new Vector3(frame.right[0]*side,0,frame.right[2]*side).normalize();
      const first=new Raycaster(p,lateral).intersectObjects(meshes,false)[0];
      assert.ok(first&&first.distance>52&&first.distance<limit,`expected near face at ${station}; hit ${first?.distance}`);
      assert.ok(first.face.normal.dot(lateral)<-.4,'the visible normal faces back into the valley');
    }
  }finally{
    for(const g of geo.values())g.dispose();
    material.dispose();
  }
});
