import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { detailPlan, roadObstacles } from '../src/world-tour-scene.js';
import { createSceneryKit, sceneryPlan, propParts, SCENERY_CHUNK_METRES, terrainHeight } from '../src/world-tour-scenery.js';

const corridors = {
  taipei: [7200, 9250, 1, ['banyan','bus-stop','traffic-light'], 1422],
  alpine: [3060, 4780, -1, ['rail-track','signal','maintenance-hut'], 998],
  coastal: [4700, 6450, 1, ['sea-wall','dune-grass'], 822],
  cosmic: [8520, 9900, 1, ['habitat','antenna','solar-panel'], 603],
};
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const chunks = (from, to) => Array.from({length: Math.ceil(to / SCENERY_CHUNK_METRES) - Math.floor(from / SCENERY_CHUNK_METRES)},
  (_, i) => Math.floor(from / SCENERY_CHUNK_METRES) + i);

test('reference corridor species are in the actual streamed road-side slots at every tier', () => {
  for (const [id,[from,to,side,species]] of Object.entries(corridors)) {
    for (const tier of ['low','medium','high']) {
      const visible = chunks(from,to).flatMap(i => detailPlan(id,i,tier,true))
        .filter(x => x.side === side && x.slot < 2 && x.distance >= from + 90 && x.distance < to - 90);
      assert.ok(visible.length > 15, id + ': retain a continuous detail corridor');
      assert.ok(visible.filter(x => species.includes(x.kind)).length / visible.length > .65,
        id + ': atlas species must dominate, not uniformly random props');
    }
  }
});

test('the four corridors preserve road-contact data, distant scenery, terrain anchors and close to the original detail budget', () => {
  const outsideBefore = {
    // Includes 21 approved shop/arcade → lantern stall swaps; all other slots stayed identical.
    taipei:'4023f862e2703f8471dcc562221dd54c9b74d5b1896b568e1b01da8da70d9ddc',
    // Same stable slope slots except the approved removal of rack segments up to km 4.920.
    alpine:'6fed7061fba41ac68f97adddd41b919cf7d9ede5f50fed4c163b1cf8b0413fc2',
    coastal:'b5e053163e219eb53a915fe55bd953c853079b1ca37c9c9dc23cbc52d7f1f182',
    cosmic:'c1535f5f3916787c76ea5b3e74da7ec8f3b83c0df4e6c37badfcd1445217c51b',
    // Tokyo's tunnel clearance from the reference branch was already present before the atlas merge.
    // 2026-12-11: rail props in the two Hyperdrive bores also stand behind the wall (tunnel-interior.md).
    tokyo:'3207bd0c76957fd5fb54860be46cc3114655ea590a5cbcb1793404ead05f519b',
  };
  const kit = createSceneryKit();
  try {
    for (const [id,[from,to,side,,before]] of Object.entries(corridors)) {
      const outside = [];
      for(let i = 0; i < 84; i++) {
        const start = i * SCENERY_CHUNK_METRES;
        if (from - SCENERY_CHUNK_METRES <= start && start <= to) continue;
        if (id === 'alpine' && 5760 <= start && start <= 7880) continue;
        if (id === 'taipei' && 120 <= start && start < 1700) continue; // separately asserted office boulevard
        outside.push(sceneryPlan(id,i));
      }
      assert.equal(digest(outside),outsideBefore[id],id + ': no out-of-corridor changes');
      const items = chunks(from,to).flatMap(i => detailPlan(id,i,'high',true)).filter(x => x.distance >= from && x.distance < to);
      const potentialParts = items.reduce((n,x) => n + propParts(x.kind).length,0);
      assert.ok(potentialParts <= before * 1.08,id + ': no more than 8% extra part submissions before batching');
      for(const x of items.filter(x=>x.side===side&&x.slot<2)) {
        const ground = terrainHeight(id,x.distance,x.side,x.offset);
        assert.ok(Number.isFinite(ground));
        const model = kit.build(id,x.kind,x.size);
        kit.place(model,id,x.distance,x.side*x.offset,ground);
        assert.ok(model.position.toArray().every(Number.isFinite));
      }
      assert.equal(roadObstacles(id).length,id==='taipei'?40:0,id + ': no new road obstacles');
    }
    assert.equal(digest(Array.from({length:84},(_,i)=>sceneryPlan('tokyo',i))),outsideBefore.tokyo,'Tokyo unchanged');
  } finally { kit.dispose(); }
});

test('the visible sea-wall ribbons align down the course; buttresses stay beyond the shoulder', () => {
  const wall = propParts('sea-wall');
  assert.ok(Math.max(...wall.map(x => x.max.z)) - Math.min(...wall.map(x => x.min.z)) >= 24);
  assert.ok(Math.max(...wall.map(x => x.max.x)) - Math.min(...wall.map(x => x.min.x)) < 5);
  const rendered = chunks(4700,6450).flatMap(i=>detailPlan('coastal',i,'high',true))
    .filter(x=>x.side===1&&x.kind==='sea-wall'&&x.slot<2&&x.distance>=4790&&x.distance<6360);
  assert.ok(rendered.length>10);
  for(const item of rendered){
    const reach = Math.min(...wall.map(x=>item.offset+x.min.x*item.size));
    assert.ok(reach>=12);
    assert.ok(terrainHeight('coastal',item.distance,item.side,item.offset)+
      Math.max(...wall.map(x=>x.max.y*item.size))>-.6);
  }
});

test('the coastal lighthouse approach has a continuous low left-side vista', () => {
  for (const distance of [1320, 1380, 1440]) {
    assert.ok(terrainHeight('coastal', distance, -1, 48, true) < 2);
    assert.ok(terrainHeight('coastal', distance, -1, 92, true) < 2);
  }
  // The Low cape is deliberately lower for the Home sightline; the keeper compound still needs a level bed.
  for (const lateral of [48, 68, 92]) {
    const bed = terrainHeight('coastal', 1630, -1, lateral, true);
    assert.ok(Math.abs(bed - 2) < .01, `the lowered keeper bed stays level at lateral ${lateral}: ${bed}`);
  }
  assert.ok(terrainHeight('coastal', 2000, -1, 92, true) > 10);
  assert.ok(Math.abs(terrainHeight('coastal', 1200, -1, 48, true) -
    terrainHeight('coastal', 1201, -1, 48, true)) < 1);
});
