import test from 'node:test';
import assert from 'node:assert/strict';
import { createSceneryKit, terrainHeight } from '../src/world-tour-scenery.js';

test('the Coastal Horizon headland shapes and shades both existing ground banks without adding draws',()=>{
  const kit=createSceneryKit();
  try {
    const near=kit.terrain('coastal',28), next=kit.terrain('coastal',29), away=kit.terrain('coastal',12);
    assert.equal(near.children.length,2);
    assert.equal(near.children.length,away.children.length);
    for(const [i,side] of [-1,1].entries()){
      const g=near.children[i].geometry, after=next.children[i].geometry, outside=away.children[i].geometry;
      assert.equal(g.getAttribute('position').count,outside.getAttribute('position').count);
      assert.equal(g.index.count,outside.index.count);
      assert.equal(near.children[i].material.vertexColors,true);
      assert.equal(near.children[i].material.transparent,false);
      const last=g.getAttribute('color'), first=after.getAttribute('color');
      assert.ok(last.array.some(c=>Math.abs(c-1)>.12));
      assert.ok(outside.getAttribute('color').array.every(c=>c===1));
      for(let ring=0;ring<4;ring++){
        const a=last.count-4+ring;
        assert.equal(last.getX(a),first.getX(ring));
        assert.equal(last.getY(a),first.getY(ring));
        assert.equal(last.getZ(a),first.getZ(ring));
      }
      const [min,max]=side===-1?[16,37]:[-38,-24];
      const slope=terrainHeight('coastal',3450,side,25);
      assert.ok(slope>=min&&slope<=max, `windward slope remains grounded (measured ${slope})`);
    }
    assert.ok(terrainHeight('coastal',3450,-1,15)<0);
  } finally { kit.dispose(); }
});

test('coastal cliff dressing stays against the low-tier interpolated banks',()=>{
  for(let s=2890;s<4710;s+=3){
    const a=Math.floor(s/20)*20, t=(s-a)/20;
    for(const side of [-1,1])for(const lateral of [15,25,48,92]){
      const drawn=terrainHeight('coastal',a,side,lateral)*(1-t)+terrainHeight('coastal',a+20,side,lateral)*t;
      assert.ok(Math.abs(terrainHeight('coastal',s,side,lateral)-drawn)<.8);
    }
  }
});
