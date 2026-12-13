import test from 'node:test';
import assert from 'node:assert/strict';
import { detailSetPlan } from '../src/world-tour-details.js';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { COASTAL_SEA_LEVEL } from '../src/coastal-waterline.ts';
import { trackFrame } from '../src/track-paths.ts';

test('the endpoint reuses one right-side detail slot for grounded breakers in the finite race',()=>{
  const kit=createSceneryKit();
  try{
    for(const quality of ['medium','high']){
      const original=detailSetPlan('coastal',54,quality,null,true,false);
      const authored=detailSetPlan('coastal',54,quality,null,true,true);
      assert.equal(original.length,authored.length);
      const right=authored.find(x=>x.side===1);
      assert.equal(right.kind,'sea-spray');
      assert.equal(original.find(x=>x.side===1).kind,'billboard');
      assert.deepEqual(authored.filter(x=>x.side<0),original.filter(x=>x.side<0));
      const outsideSeawall=x=>x.kind!=='billboard'||Math.round(x.distance)!==6422&&Math.round(x.distance)!==6437;
      assert.deepEqual(detailSetPlan('coastal',53,quality,null,true,true),
        detailSetPlan('coastal',53,quality,null,true,false).filter(outsideSeawall));
      assert.deepEqual(detailSetPlan('coastal',55,quality,null,true,true),detailSetPlan('coastal',55,quality,null,true,false));
      assert.deepEqual(detailSetPlan('coastal',54,'low',null,true,true),[]);
      const mesh=kit.build('coastal',right.kind,right.size);
      kit.place(mesh,'coastal',right.distance,right.side*right.offset,0,true);
      assert.ok(Math.abs(mesh.position.y-COASTAL_SEA_LEVEL-.03)<.001);
      const f=trackFrame('coastal',right.distance,true);
      const open=(mesh.position.x-f.point.x)*f.right[0]+(mesh.position.z-f.point.z)*f.right[2];
      assert.ok(open>137.9&&open<138.1,'foam reaches open water instead of hiding behind the inward slope');
    }
  } finally {kit.dispose();}
});
