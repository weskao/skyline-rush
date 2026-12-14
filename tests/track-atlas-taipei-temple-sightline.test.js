import test from 'node:test';
import assert from 'node:assert/strict';
import { detailPlan, roadObstacles } from '../src/world-tour-scene.js';
import { Box3 } from 'three';
import { sceneryPlan, createSceneryKit, isSolidProp } from '../src/world-tour-scenery.js';

test('Taipei opens the temple approach by relocating one non-solid shelter, not deleting street props', () => {
  const changed = [];
  for (let c=40;c<=43;c++) {
    const before = sceneryPlan('taipei',c);
    const after = detailPlan('taipei',c,'high');
    assert.equal(after.length,before.length);
    before.forEach((item,i)=>{
      if (item.side === after[i].side && item.offset === after[i].offset) return;
      changed.push(item);
      assert.ok(Math.abs(after[i].distance-item.distance)<=18);
      assert.equal(item.kind,'bus-stop');
      assert.ok(!isSolidProp(item) && !isSolidProp(after[i]));
      for (const key of ['kind','slot','size']) assert.equal(after[i][key],item[key]);
      assert.ok(detailPlan('taipei',c,'low').some(x=>x.kind===item.kind && x.distance===after[i].distance));
    });
  }
  assert.equal(changed.length,1);
  assert.equal(Math.round(changed[0].distance),4962);
  const props=[40,41,42].flatMap(c=>detailPlan('taipei',c,'high'));
  const shelter=props.find(x=>x.kind==='bus-stop'&&Math.abs(x.distance-changed[0].distance)<19);
  assert.equal(shelter.offset,changed[0].offset,'shelter remains at its original sidewalk setback');
  const kit=createSceneryKit();
  try {
    const bounds=i=>new Box3().setFromObject(kit.place(kit.build('taipei',i.kind,i.size),
      'taipei',i.distance,i.side*i.offset));
    const shelterBox=bounds(shelter);
    assert.ok(props.every(p=>p===shelter||!shelterBox.intersectsBox(bounds(p))));
  } finally { kit.dispose(); }
  assert.equal(roadObstacles('taipei').length,41);
});
