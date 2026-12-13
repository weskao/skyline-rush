import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import * as backdrop from '../src/classic-backdrop.ts';

test('the normal sheltered bay gains pale sunset light without changing the earlier coast or other presets',()=>{
  const sky=(distance,id='coastal',preset='track',endless=false,quality='high')=>
    backdrop.coastalShelteredSky?.(id,preset,endless,quality,distance) ?? 0;
  assert.equal(sky(6560),0);
  assert.equal(sky(6650),0);
  assert.ok(sky(7050)>.4 && sky(7050)<.7);
  assert.equal(sky(7800),1);
  assert.equal(sky(10220),1,'the finish buffer does not reset the palette');
  assert.equal(sky(8800,'coast'),0,'Coastal Highway is not changed');
  assert.equal(sky(8800,'coastal','night'),0);
  assert.equal(sky(8800,'coastal','track',true),0);
  assert.equal(sky(8800,'coastal','track',false,'low'),0);
  assert.equal(sky(NaN),0);
});


test('the coastal low cloud shelf is reused for finite default coastal skies without touching the bay palette or other tracks',()=>{
 const stage=new THREE.Scene(),box=new THREE.BoxGeometry();
 const world=backdrop.createClassicBackdrop(stage,box,()=>{}), u=world.sky.material.uniforms;
 const run=(id,preset,endless,q,t,m)=>world.updateSky(id,preset,endless,q,t,m);
 try{
  assert.equal(stage.children.length,5);
  assert.equal(world.sky.material.depthWrite,false);
  assert.ok(u.coastalMarineCloud,'the authored marine layer lives in the same sky pass');
  const field=u.coastalMarineCloud;
  run('coastal','track',false,'high',0,1400);
  const high=field.value;assert.ok(high>.6);assert.equal(u.coastalBayLight.value,0);
  assert.match(world.sky.material.fragmentShader,/coastalLowCloud/);
  assert.match(world.sky.material.fragmentShader,/coastalMarineCloud > 0\.\) p = dir\.xz\s*\/\s*max\(\.035,\s*h\s*\+\s*\.05\)/,
    'marine sky uses a continuous horizon projection, not constant-height vertical streaks');
  assert.match(world.sky.material.fragmentShader,/coastalLowBand=smoothstep\(\.014,\.086,h\)/);

  assert.match(world.sky.material.fragmentShader,/coastalMarineCloud[^;]+time|time[^;]+coastalMarineCloud/);
  run('coastal','track',false,'medium',2,7900);
  assert.ok(field.value>0&&field.value<high);assert.equal(u.coastalBayLight.value,1);
  assert.equal(u.time.value,2);
  for(const [id,preset,loop,q] of [
    ['coastal','track',false,'low'],['coastal','track',true,'high'],['coastal','night',false,'high'],
    ['coast','track',false,'high'],['monsoon-ruins','track',false,'high'],
  ]){run(id,preset,loop,q,0,8100);assert.equal(field.value,0);}
 }finally{for(const o of stage.children){if(o.geometry!==box)o.geometry.dispose();o.material.dispose();}box.dispose();}
});
