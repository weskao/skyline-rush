import test from 'node:test';
import assert from 'node:assert/strict';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { COASTAL_SEA_LEVEL } from '../src/coastal-waterline.ts';

test('finite Coastal upper shoreline keeps its shape while its sea-facing cliff ends below the water',()=>{
  const kit=createSceneryKit();
  try {
    const near=kit.terrain('coastal',46,false,false,null,true,true);
    const neighbor=kit.terrain('coastal',47,false,false,null,true,true);
    const old=kit.terrain('coastal',46,false,false,null,true,false);
    const low=kit.terrain('coastal',46,true,false,null,true,true);
    const lowOld=kit.terrain('coastal',46,true,false,null,true,false);
    const mesh=near.children[0], pos=mesh.geometry.getAttribute('position');
    const next=neighbor.children[0].geometry.getAttribute('position');
    const baseline=old.children[0].geometry.getAttribute('position');
    const strata=11, base=8*strata, rings=3;
    assert.equal(near.children.length,1,'same opaque paired terrain pass');
    assert.equal(baseline.count,base);
    const wallVertices=(2*(strata-1)+1)*4+(strata-1)*4;
    const toeStart=base+wallVertices;
    assert.equal(pos.count,toeStart+strata*rings,'existing edge, rock break, and submerged toe are separate rows');
    assert.deepEqual(pos.array.slice(0,base*3/2),baseline.array.slice(0,base*3/2),'original inland slope remains');
    assert.deepEqual(pos.array.slice((base/2+wallVertices)*3,toeStart*3),baseline.array.slice(base*3/2),
      'original seaside slope begins after the added inland wall');
    for(let row=0;row<strata;row++){
      const outer=strata*4+row*4+3, newTop=toeStart+row*rings;
      assert.deepEqual([...pos.array.slice(newTop*3,newTop*3+3)],[...baseline.array.slice(outer*3,outer*3+3)]);
      assert.ok(pos.getY(newTop+1)<pos.getY(newTop));
      assert.ok(pos.getY(newTop+2)<COASTAL_SEA_LEVEL-.25);
    }
    assert.deepEqual([...pos.array.slice((pos.count-rings)*3)],[...next.array.slice(toeStart*3,(toeStart+rings)*3)]);
    assert.equal(low.children[0].geometry.getAttribute('position').array.join(),lowOld.children[0].geometry.getAttribute('position').array.join());
  } finally{kit.dispose();}
});
