import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { createFrostbiteRaceScene } from '../src/frostbite-race-scene.ts';
import { FROSTBITE_TRACK, frostbiteFrame } from '../src/courses/frostbite-race.ts';

test('Frostbite basin ice uses existing tiles, clears the swept road and continues after finish',()=>{
  const race=createFrostbiteRaceScene(new Scene()), end=frostbiteFrame(FROSTBITE_TRACK.length);
  const f=new Vector3(...end.forward), center=new Vector3(end.point.x,end.point.y,end.point.z),world=new Vector3();
  const samples=[];
  for(let s=0;s<FROSTBITE_TRACK.length;s+=8)samples.push(frostbiteFrame(s).point);
  for(let s=0;s<=850;s+=8)samples.push({x:center.x+f.x*s,z:center.z+f.z*s});
  let tiles=0,points=0,continued=0;
  try{
    race.group.traverse(mesh=>{
      const g=mesh.geometry,start=g?.userData.basinIceFirstVertex;
      if(start===undefined)return;
      assert.equal(mesh.name,'canyon-terrain');
      assert.equal(mesh.parent.children.length,1,'no new tile draw');
      const p=g.getAttribute('position'), c=g.getAttribute('color');
      assert.equal(p.count,c.count);tiles++;
      for(let i=start;i<(g.userData.basinHorizonVertex??p.count);i++){
        world.fromBufferAttribute(p,i);points++;
        assert.ok(samples.every(q=>(q.x-world.x)**2+(q.z-world.z)**2>18**2),'ice in driver corridor');
        if(world.sub(center).dot(f)>24)continued++;
      }
    });
    assert.ok(tiles>=3&&points>=250&&points<1000,'bounded low-detail ice in multiple tiles');
    assert.ok(continued>=50,'finish runoff has real off-road ice');
  }finally{race.dispose();}
});
