import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createDuneTerrain as sample} from '../src/courses/dune-tempest-terrain.ts';
import {atlasCorridorClearance} from '../src/track-atlas-placement.ts';
const frame={edgeId:'dust-front',localS:250};
const pos=o=>o.geometry.attributes.position;
test('only one tiny outboard crown is lowered, no other terrain topology/budget changes',()=>{
 const a=sample(),b=sample();try{
  a.update(186,-360,'low',frame);b.update(186,-360,'high',frame);
  const altered=[];
  assert.equal(a.group.children.length,b.group.children.length);
  for(const [i,m] of a.group.children.entries()){
   const q=b.group.children[i];
   assert.equal(m.visible,q.visible);
   assert.equal(m.material.type,q.material.type);
   assert.equal(m.geometry.index.count,q.geometry.index.count);
   assert.deepEqual(m.geometry.index.array,q.geometry.index.array);
   assert.deepEqual(m.geometry.attributes.uv.array,q.geometry.attributes.uv.array);
   assert.deepEqual(m.geometry.attributes.color.array,q.geometry.attributes.color.array);
   for(let n=0;n<pos(m).count;n++){
    assert.equal(pos(m).getX(n),pos(q).getX(n));assert.equal(pos(m).getZ(n),pos(q).getZ(n));
    const dy=pos(m).getY(n)-pos(q).getY(n);
    if(!dy)continue;
    const x=m.position.x+pos(m).getX(n),z=m.position.z+pos(m).getZ(n);
    assert.ok(dy>0&&dy<=11,[x,z,dy]);
    assert.ok(x>=168&&x<=204&&z>=-380&&z<=-348,[x,z]);
    assert.ok(atlasCorridorClearance('dune-tempest',x,z)>32,[x,z]);
    altered.push([x,z,dy]);
   }
  }
  const[left,right]=[96,288].map(x=>b.group.children.find(m=>m.position.x===x&&m.position.z===-288));
  for(let row=0;row<25;row++)assert.equal(pos(left).getY(row*25+24),pos(right).getY(row*25));
  assert.ok(altered.length>=4&&altered.length<=20,altered);
  assert.ok(Math.max(...altered.map(a=>a[2]))>=5);
 }finally{a.dispose();b.dispose();}
});
test('low is byte-identical after tier toggles; no material, geometry or attribute replacement',()=>{
 const a=sample(),b=sample();try{
  const held=b.group.children.map(m=>[m.geometry,m.material,pos(m),m.geometry.attributes.normal]);
  for(const quality of ['low','high','medium','low','high','low']){
   a.update(186,-360,'low',frame);b.update(186,-360,quality,frame);
   for(const [i,m] of b.group.children.entries()){
    [m.geometry,m.material,pos(m),m.geometry.attributes.normal].forEach((member,j)=>assert.equal(member,held[i][j]));
    if(quality==='low'){
     assert.deepEqual(pos(m).array,pos(a.group.children[i]).array);
     assert.deepEqual(m.geometry.attributes.normal.array,a.group.children[i].geometry.attributes.normal.array);
    }
   }
  }
 }finally{a.dispose();b.dispose();}
});
test('independent terrain instances retain exact opposite tiers and never enqueue duplicate uploads',()=>{
 const race=sample(),preview=sample();
 try{
  const tile=(g,x)=>g.group.children.find(m=>m.position.x===x&&m.position.z===-288);
  for(const x of [96,288]){
   const a=tile(race,x),b=tile(preview,x);
   assert.notEqual(a.geometry,b.geometry);
   assert.notEqual(pos(a),pos(b));assert.notEqual(a.geometry.attributes.normal,b.geometry.attributes.normal);
   assert.equal(race.group.children.length,preview.group.children.length);
  }
  const p0=pos(tile(preview,96)).array.slice(), n0=tile(preview,96).geometry.attributes.normal.array.slice();
  for(let cycle=0;cycle<6;cycle++){
   const cpuRace=tile(race,96);
   race.update(184,-360,'high',frame);
   const versions=[pos(cpuRace).version,cpuRace.geometry.attributes.normal.version];
   for(const q of ['high','high','medium','high'])race.update(185,-361,q,frame);
   assert.deepEqual([pos(cpuRace).version,cpuRace.geometry.attributes.normal.version],versions);
   preview.update(184,-360,'low',frame);
   assert.deepEqual(pos(tile(preview,96)).array,p0);assert.deepEqual(tile(preview,96).geometry.attributes.normal.array,n0);
   assert.notDeepEqual(pos(cpuRace).array,p0);
   race.update(184,-360,'low',frame);
   for(const x of [96,288])for(const key of ['position','normal']){
    assert.equal(tile(race,x).geometry.attributes[key].updateRanges.length,1);
    assert.equal(tile(preview,x).geometry.attributes[key].updateRanges.length,0);
   }
   assert.deepEqual(pos(cpuRace).array,p0);assert.deepEqual(cpuRace.geometry.attributes.normal.array,n0);
  }
 }finally{race.dispose();preview.dispose();}
});
