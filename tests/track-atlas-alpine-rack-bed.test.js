import test from 'node:test';
import assert from 'node:assert/strict';
import {createSceneryKit} from '../src/world-tour-scenery.js';
import {trackFrame} from '../src/track-paths.ts';
import {ALPINE_RACK_FROM,ALPINE_RACK_TO,alpineRackSection} from '../src/alpine-rack-bed.ts';

test('the continuous Alpine rack bed and sleepers stay grounded on the left, share terrain, and align at stream seams',()=>{
  const kit=createSceneryKit();
  try{
    const left=chunk=>kit.terrain('alpine',chunk,false).children.find(x=>x.name==='alpine sculpted left terrain').geometry;
    const before=left(20);
    assert.equal(before.attributes.position.count,before.userData.baseTerrainVertices);
    const one=left(30),two=left(31);
    assert.ok(one.attributes.position.count>one.userData.baseTerrainVertices);
    assert.ok(two.attributes.position.count>two.userData.baseTerrainVertices);
    assert.equal(one.attributes.color.count,one.attributes.position.count);
    const link=(g)=>{
      const p=g.attributes.position;
      return new Set(Array.from({length:p.count-g.userData.baseTerrainVertices},(_,i)=>{
        const j=i+g.userData.baseTerrainVertices;
        return [p.getX(j),p.getY(j),p.getZ(j)].join(',');
      }));
    };
    const next=link(two);
    assert.ok([...link(one)].filter(v=>next.has(v)).length>=15,'rail and ballast meet at every chunk cut');
    for(let s=ALPINE_RACK_FROM;s<=ALPINE_RACK_TO;s+=75){
      const f=trackFrame('alpine',s,true), profile=alpineRackSection(s);
      for(const [x,y,z] of profile){
        assert.ok((x-f.point.x)*f.right[0]+(z-f.point.z)*f.right[2]<-18.5);
        assert.ok(y>f.point.y-.5);
      }
    }
  }finally{kit.dispose();}
});
