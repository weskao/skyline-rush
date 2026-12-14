import test from 'node:test';
import assert from 'node:assert/strict';
import { createSceneryKit, terrainHeight } from '../src/world-tour-scenery.js';
import { coastalHeadlandTints } from '../src/coastal-windward-headland.ts';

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

test('headland split exposes darker sea-facing stone and a warm stratified inland face',()=>{
  const inland=coastalHeadlandTints(3150,4350,-1,101);
  const shore=coastalHeadlandTints(3150,4350,1,101);
  const band=(tint,ring)=>Array.from({length:101},(_,i)=>tint.getY(i*4+ring));
  const rock=band(inland,2);
  const sea=band(shore,2);
  assert.ok(Math.min(...rock)<.38);
  assert.ok(rock.some(v=>v>.99));
  assert.ok(Math.min(...sea)<.35);
  assert.ok(sea.some(v=>v>1.04),'light salt patches remain visible on the dark rock');
  assert.ok(band(inland,0).every(v=>v>.68 && v<1.24),'do not black out the driving edge');
});

test('sheltered bay tint separates dark olive shrubs from exposed sand with no end seam',()=>{
  const green=coastalHeadlandTints(7050,9550,-1,201);
  const ratios=Array.from({length:201},(_,i)=>green.getX(i*4+2)/green.getY(i*4+2));
  assert.ok(Math.min(...ratios)<.85,'dark olive scrub needs a greener channel than bare sand');
  assert.ok(Math.max(...ratios)>1.28,'bare sand pockets retain ochre');
  assert.deepEqual(Array.from(coastalHeadlandTints(10520,10760,1,15).array).slice(0,12),Array(12).fill(1));
});
