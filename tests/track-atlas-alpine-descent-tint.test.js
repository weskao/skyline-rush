import assert from 'node:assert/strict';
import test from 'node:test';
import {createSceneryKit} from '../src/world-tour-scenery.js';

test('the inner descent shows exposed granite ribbons without changing terrain or snowbank LOD',()=>{
  const kit=createSceneryKit(),roots=[];
  const get=(c,low=false,finite=true)=>{
    const r=kit.terrain('alpine',c,low,true,null,false,finite);roots.push(r);
    return r.children;
  };
  try {
    const [inner,outer]=get(71),[old,oldOuter]=get(71,false,false);
    const pos=m=>m.geometry.attributes.position.array;
    const ink=m=>m.geometry.attributes.color.array;
    const count=inner.geometry.userData.baseTerrainVertices;
    assert.equal(count,44);
    assert.deepEqual(pos(inner).slice(0,count*3),pos(old).slice(0,count*3));
    assert.deepEqual(inner.geometry.index.array,old.geometry.index.array,'inside the descent the material remains on the base terrain');
    assert.deepEqual(ink(outer).slice(0,count*3),ink(oldOuter).slice(0,count*3));
    const first=ink(inner),base=ink(old);
    assert.ok(first.some((x,i)=>x<base[i]-.24),'snow-covered left descent needs visible exposed rocky folds');
    let contrast=0;
    for(let i=0;i<count;i+=4){
      for(const k of [i,i+3])
        assert.deepEqual(first.slice(k*3,k*3+3),base.slice(k*3,k*3+3),'leave shoulder and high drifting snow unchanged');
      if(first[(i+2)*3]<base[(i+2)*3]-.45)contrast++;
    }
    assert.ok(contrast>=4,'multiple rows carry visible slate, not just one arbitrary pixel');
    const neighbor=get(72)[0];
    assert.deepEqual(ink(neighbor).slice(0,12),first.slice((count-4)*3,count*3),'streaming seam matches exactly');
    for(const c of [68,76]) for(const [side,m] of get(c).entries()){
      const old=get(c,false,false)[side];
      assert.deepEqual(ink(m).slice(0,132),ink(old).slice(0,132),'outside window keep old palettes');
    }
    const low=get(71,true),lowOld=get(71,true,false);
    for(const i of [0,1]){
      const baseN=low[i].geometry.userData.baseTerrainVertices*3;
      assert.deepEqual(ink(low[i]).slice(0,baseN),ink(lowOld[i]).slice(0,baseN));
    }
  }finally{roots.forEach(r=>r.children.forEach(m=>m.geometry.dispose()));kit.dispose();}
});
