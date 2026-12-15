import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Group,Vector3} from 'three';
import {createPickupCollectVfx} from '../src/pickup-collect-vfx.js';
import {PICKUP_SIZES} from '../src/pickup-art.js';
const d=1760.8925000000197,x=.22629641764527;
function draw({trackId='coast',quality='high',eventQuality=quality,tier='cell',endless=false,
  reducedMotion=false,follow=true,rival=false,taken=true,altitude=0,eventAltitude=0,inShortcut=false,
  position=d,lane=x,pickupDistances=[1751,1759],inspectFeedback=false}={}){
 const scene=new Scene(),pose=new Group(),marker=new Group(),model=[];
 scene.add(pose);
 const vfx=createPickupCollectVfx(scene,pose,null);
 try{
  const frame={trackId,quality,endless,reducedMotion,enabled:true,pose,distance:position,
    car:{x:lane,altitude,inShortcut},roadCenter:()=>0};
  const items=pickupDistances.map(distance=>({tier,distance,x:0,altitude:eventAltitude,taken}));
  const original=structuredClone(items);
  for(const [i,item] of items.entries()){
   if(!taken)continue;
   assert.ok(vfx.spawn(tier,item,{follow,rival,markerTime:22.33333333+i/12,quality:eventQuality,reducedMotion}));
   if(i===0&&items.length>1)for(let at=0;at<5;at++)vfx.update(1/60,frame);
  }
  vfx.drawAbsorbing(marker,{add(kind,matrix){
   const scale=new Vector3().setFromMatrixScale(matrix).x/PICKUP_SIZES[kind];
   model.push({kind,scale,position:new Vector3().setFromMatrixPosition(matrix).toArray()});
  }},frame,1/60);
  assert.deepEqual(items,original,'Never alter pickup or reward state');
  if(!inspectFeedback)return model;
  vfx.update(1/60,frame);
  return {model,active:vfx.activeCount(),shards:vfx.group.children.filter(group=>group.visible&&group.userData.tier===tier)
    .map(group=>group.getObjectByName('energy shards').count)};

 }finally{vfx.dispose();}
}
test('Coast ground CELL pair in the held normal chase leaves collection feedback without submitting either spent model',()=>{
 for(const quality of ['high','medium']){
   const candidate=draw({quality,inspectFeedback:true}), baseline=draw({quality,trackId:'canyon',inspectFeedback:true});
   assert.equal(candidate.model.length,0);assert.equal(baseline.model.length,2);
   assert.equal(candidate.active,2);assert.deepEqual(candidate.shards,baseline.shards);
   assert.ok(candidate.shards.every(count=>count>0));
   for(let i=0;i<2;i++){
     assert.equal(baseline.model[i].kind,'cell');
     assert.ok(baseline.model[i].scale>.30);
   }
 }
});
test('Coast leaves rival, approach, low, reduced, air/shortcut, far or off-lane and other absorbed types alone',()=>{
 for(const condition of [{endless:true},{quality:'low'},{quality:'low',eventQuality:'high'},
   {quality:'high',eventQuality:'low'},{altitude:.005},{eventAltitude:.005},{inShortcut:true},
   {lane:2.8},{position:1771,pickupDistances:[1759]},{position:1739,pickupDistances:[1751]},
   {tier:'can',pickupDistances:[1759]},{tier:'tank',pickupDistances:[1759]},{tier:'overcharge',pickupDistances:[1759]}])
   assert.deepEqual(draw(condition),draw({...condition,trackId:'canyon'}),JSON.stringify(condition));
 for(const condition of [{follow:false},{rival:true},{taken:false},{reducedMotion:true}])
   assert.deepEqual(draw(condition),[],JSON.stringify(condition));
});
