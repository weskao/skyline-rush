import test from 'node:test';
import assert from 'node:assert/strict';
import { coastalBayRise, coastalBayColor } from '../src/coastal-sheltered-bay.ts';
import { createSceneryKit } from '../src/world-tour-scenery.js';

test('Coastal Horizon sheltered bay starts beyond the headland and leaves the shoulder grade unchanged', () => {
  for (const side of [-1,1]) for (let s=6500;s<=10600;s+=10) {
    assert.equal(coastalBayRise(s,side,0),0);
    const offset=coastalBayRise(s,side,3);
    assert.ok(offset>=0 && offset<=19);
    if(s<=6650 || s>=10520) assert.equal(offset,0);
  }
  assert.ok(coastalBayRise(7900,1,3)>6);
  assert.ok(coastalBayRise(10200,1,3)>5);
  assert.ok(coastalBayRise(7900,-1,2)>2);
  assert.equal(coastalBayColor(7900,1,0,0),1);
  assert.notEqual(coastalBayColor(7900,1,3,0),1);
});

test('bay banks reuse both ground meshes and meet exactly at chunk boundaries',()=>{
  const kit=createSceneryKit();
  try {
    for(const low of [false,true]){
      const a=kit.terrain('coastal',67,low), b=kit.terrain('coastal',68,low), original=kit.terrain('coastal',22,low);
      assert.equal(a.children.length,2);
      for(let i=0;i<2;i++) {
        const first=a.children[i].geometry, next=b.children[i].geometry;
        assert.equal(first.index.count,original.children[i].geometry.index.count);
        for(const key of ['position','color']){
          const u=first.getAttribute(key), v=next.getAttribute(key);
          assert.deepEqual([...u.array.slice(-12)],[...v.array.slice(0,12)]);
        }
      }
    }
    const runoff=kit.terrain('coastal',84,false,true);
    assert.ok(runoff.children.every(bank=>bank.geometry.getAttribute('color').array.some(x=>x!==1)));
  } finally { kit.dispose(); }
});
