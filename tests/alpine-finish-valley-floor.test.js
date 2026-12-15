import assert from 'node:assert/strict';
import test from 'node:test';
import { MathUtils } from 'three';
import { alpineDeepValleyFloorDrop } from '../src/alpine-descent-valley.ts';

test('the Alpine fallback stays below the exit scenery in the +158m and +180m finish views',()=>{
  assert.equal(alpineDeepValleyFloorDrop(10158),3);
  assert.equal(alpineDeepValleyFloorDrop(10180),3);
  assert.equal(alpineDeepValleyFloorDrop(10240),0);
  for(let s=10185;s<10240;s++){
    const a=alpineDeepValleyFloorDrop(s),b=alpineDeepValleyFloorDrop(s+1);
    assert.ok(b<=a&&a-b<.09);
  }
});

test('the authored Alpine valley and original near-finish floor depths are unchanged',()=>{
  const smooth=MathUtils.smoothstep;
  for(let s=0;s<=10125;s+=5){
    const edge=smooth(s,8430,8560)*(1-smooth(s,10000,10200));
    const depth=27*(1-.42*smooth(s,9160,9850))+55*(1-smooth(s,8700,9100));
    assert.equal(alpineDeepValleyFloorDrop(s),edge*depth);
  }
});

test('the finish drop reuses the same fallback mesh and does not affect Low or Endless',async()=>{
  const { Scene, BoxGeometry, Matrix4 } = await import('three');
  const { createClassicBackdrop } = await import('../src/classic-backdrop.ts');
  const scene=new Scene(), box=new BoxGeometry(), identity=new Matrix4();
  const { sea, updateSky }=createClassicBackdrop(scene,box,(mesh,index)=>mesh.setMatrixAt(index,identity));
  const { geometry, material }=sea;
  const assertState=(tier,endless,y)=>{
    updateSky('alpine','track',endless,tier,0,10180);
    assert.equal(sea.position.y,y);
    assert.equal(sea.geometry,geometry);
    assert.equal(sea.material,material);
    assert.equal(sea.position.x,0);
    assert.equal(sea.position.z,0);
  };
  assertState('high',false,-9);
  assertState('medium',false,-9);
  assertState('low',false,-6);
  assertState('high',true,-6);
});
