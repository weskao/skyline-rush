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
    assert.equal(pos.count,base+strata*rings,'existing edge, rock break, and submerged toe are separate rows');
    assert.equal(pos.array.slice(0,base*3).join(),baseline.array.join(),'upper terrain and road-facing banks remain byte identical');
    for(let row=0;row<strata;row++){
      const outer=strata*4+row*4+3, newTop=base+row*rings;
      assert.deepEqual([...pos.array.slice(newTop*3,newTop*3+3)],[...baseline.array.slice(outer*3,outer*3+3)]);
      assert.ok(pos.getY(newTop+1)<pos.getY(newTop));
      assert.ok(pos.getY(newTop+2)<COASTAL_SEA_LEVEL-.25);
    }
    assert.deepEqual([...pos.array.slice((pos.count-rings)*3)],[...next.array.slice(base*3,(base+rings)*3)]);
    assert.equal(low.children[0].geometry.getAttribute('position').array.join(),lowOld.children[0].geometry.getAttribute('position').array.join());
  } finally{kit.dispose();}
});
