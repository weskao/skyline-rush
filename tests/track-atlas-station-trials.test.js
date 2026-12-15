import {test} from 'node:test';
import assert from 'node:assert/strict';
const modulePath='./fixtures/atlas-station-trials.mjs';
test('an earlier in-frustum but pixel-empty trial remains in a strict final failure',async()=>{
 const m=await import(modulePath).catch(()=>null);
 assert.equal(typeof m?.atlasStationTrials,'function','station trials must retain earlier observations without modifying the accepted result');
 const diary=m.atlasStationTrials(true);
 const original={mounted:true,inFrustum:true,target:7000,pos:[1,2,3]};
 diary.record({target:7000,lead:55,frame:6,inFrustum:true,changedPixels:0,position:original.pos});
 original.pos[0]=9;
 diary.record({target:7000,lead:85,frame:15,inFrustum:false,changedPixels:null,position:[4,5,6]});
 const failure={mounted:true,inFrustum:false,target:7000};
 const result=diary.finish(failure);
 assert.deepEqual(result,{...failure,trials:[
  {target:7000,lead:55,frame:6,inFrustum:true,changedPixels:0,position:[1,2,3]},
  {target:7000,lead:85,frame:15,inFrustum:false,changedPixels:null,position:[4,5,6]},
 ]});
 assert.equal(failure.trials,undefined);
 const disabled=m.atlasStationTrials(false); disabled.record({inFrustum:true,changedPixels:7});
 assert.equal(disabled.finish(failure),failure);
});
test('retaining failed evidence never upgrades a final failure or invalidates a success',async()=>{
 const {atlasStationTrials}=await import(modulePath), diary=atlasStationTrials(true);
 const strict=r=>r.mounted&&r.inFrustum&&r.player&&Number.isFinite(r.drawDelta)&&r.drawDelta>=0&&r.drawDelta<=2&&r.changedPixels>0&&r.playerCenterPixels===0;
 diary.record({inFrustum:true,changedPixels:120,drawDelta:3});
 const rejected={mounted:true,inFrustum:false,player:true};
 assert.equal(Boolean(strict(diary.finish(rejected))),false);
 const accepted={mounted:true,inFrustum:true,player:true,drawDelta:1,changedPixels:120,playerCenterPixels:0};
 assert.equal(strict(diary.finish(accepted)),true);
});
