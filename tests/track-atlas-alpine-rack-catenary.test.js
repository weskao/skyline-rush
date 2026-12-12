import test from 'node:test';
import assert from 'node:assert/strict';
import { createSceneryKit, SCENERY_CHUNK_METRES } from '../src/world-tour-scenery.js';
import { trackFrame } from '../src/track-paths.ts';
import { alpineRackHeight } from '../src/alpine-rack-bed.ts';

function mouthAt(g, s) {
  const f=trackFrame('alpine',s,true), h=alpineRackHeight(s), out=[];
  const p=g.attributes.position;
  for(let i=g.userData.baseTerrainVertices;i<p.count;i++){
    const a=[p.getX(i)-f.point.x,p.getY(i)-f.point.y,p.getZ(i)-f.point.z];
    const dot=v=>a.reduce((sum,x,j)=>sum+x*v[j],0);
    if(Math.abs(dot(f.forward))<.008&&dot(f.right)<-23.5&&dot(f.right)>-24.7&&dot(f.up)-h>4.25&&dot(f.up)-h<5.48)
      out.push([p.getX(i),p.getY(i),p.getZ(i)].join(','));
  }
  return new Set(out);
}

function findPortalWire(g,s){
  const frame=trackFrame('alpine',s,true), h=alpineRackHeight(s);
  return [...mouthAt(g,s)].map(v=>v.split(',').map(Number).reduce((sum,x,i)=>
    sum+(x-[frame.point.x,frame.point.y,frame.point.z][i])*frame.up[i],-h));
}

test('Alpine rack overhead line stays above the rail, meets both sides of stream cuts and is omitted in Low',()=>{
  const kit=createSceneryKit(), chunk=Math.ceil(3260/SCENERY_CHUNK_METRES), s=chunk*SCENERY_CHUNK_METRES;
  function left(i,low=false){
    return kit.terrain('alpine',i,low).children.find(x=>x.name==='alpine sculpted left terrain').geometry;
  }
  try {
    assert.ok(s>3260&&s<3460,'stream seam falls in the exposed rack stretch');
    const a=left(chunk-1),b=left(chunk);
    const first=mouthAt(a,s),next=mouthAt(b,s);
    assert.ok(first.size>=4,'contact and messenger wires have indexed geometry at the seam');
    assert.deepEqual(first,next);
    const portal=findPortalWire(left(Math.floor(3205/SCENERY_CHUNK_METRES)),3205);
    assert.ok(portal.length>=4&&portal.every(v=>v<5.08),'the messenger passes below the 5.11 m tunnel opening');
    assert.equal(mouthAt(left(chunk,true),s).size,0);
    assert.equal(a.attributes.position.count,a.attributes.color.count);
    assert.equal(b.attributes.position.count,b.attributes.color.count);
  }finally{kit.dispose();}
});
