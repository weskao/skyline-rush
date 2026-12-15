import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Group,Vector3} from 'three';
import {createPickupCollectVfx} from '../src/pickup-collect-vfx.js';
import {PICKUP_SIZES} from '../src/pickup-art.js';
function draw({trackId='neon',quality='high',eventQuality=quality,tier='tank',endless=false,
 reducedMotion=false,follow=true,rival=false,alreadyCollected=true,age=0,altitude=6.017500000000028,eventAltitude=6,inShortcut=true,
 position=2451.5291666666944,lane=7.4979302526838625,pickupDistance=2450,eventLane=7.5}={}){
 const scene=new Scene(),pose=new Group(),marker=new Group(),models=[];
 scene.add(pose);
 const vfx=createPickupCollectVfx(scene,pose,null);
 try{
  const frame={trackId,quality,endless,reducedMotion,enabled:true,pose,distance:position,
   car:{x:lane,altitude,inShortcut},roadCenter:()=>0};
  const item={tier,distance:pickupDistance,x:eventLane,altitude:eventAltitude,taken:true};
  const original={...item};
  if(alreadyCollected)assert.ok(vfx.spawn(tier,item,{follow,rival,markerTime:29.48333333333294,quality:eventQuality,reducedMotion}));
  for(let i=0;i<age;i++)vfx.update(1/60,frame);
  vfx.drawAbsorbing(marker,{add(kind,matrix){
   models.push({kind,scale:new Vector3().setFromMatrixScale(matrix).x/PICKUP_SIZES[kind],
    position:new Vector3().setFromMatrixPosition(matrix).toArray()});
  }},frame,1/60);
  assert.deepEqual(item,original);
  return models;
 }finally{vfx.dispose();}
}
test('The actually collected Neon 2450 right-flight TANK uses the existing .045 finite chase cap',()=>{
 for(const quality of ['high','medium']){
  const [model]=draw({quality}),[stock]=draw({quality,trackId:'canyon'});
  assert.equal(model.kind,'tank');assert.ok(stock.scale>.9);
  assert.ok(Math.abs(model.scale-.045)<1e-7,'expected native flight scale .045');
  assert.deepEqual(model.position,stock.position,'same absorption pull');
 }
});
test('Exact scope ignores other routes, approach, tiers, Low, Reduced and old/far events',()=>{
 for(const c of [{quality:'low'},{quality:'high',eventQuality:'low'},{endless:true},
   {inShortcut:false},{position:2462},{lane:10.31},{altitude:8.11},{eventAltitude:0},{eventLane:-7.5,lane:-7.5},
   {pickupDistance:8530,position:8531,eventLane:-7.5,lane:-7.5},{pickupDistance:2451},{tier:'overcharge'}])
  assert.deepEqual(draw(c),draw({...c,trackId:'canyon'}),JSON.stringify(c));
 for(const c of [{alreadyCollected:false},{follow:false},{rival:true},{reducedMotion:true},{age:14}])
  assert.deepEqual(draw(c),[],JSON.stringify(c));
});
