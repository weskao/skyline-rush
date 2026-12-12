import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry,Scene } from 'three';
import { createClassicBackdrop } from '../src/classic-backdrop.ts';

test('Aurora lake uses the same curtain signal in the existing ice material, only within the intended visual modes',()=>{
  const scene=new Scene(),box=new BoxGeometry();
  const {sky,sea,updateSky}=createClassicBackdrop(scene,box,()=>{});
  try{
    const shared=sky.material.uniforms.auroraCurtains;
    assert.equal(sea.material.uniforms.auroraCurtains,shared);
    const original=sea.geometry,count=scene.children.length;
    assert.match(sea.material.fragmentShader,/reflectedAurora\s*=\s*atlasAuroraCurtain/);
    assert.match(sea.material.fragmentShader,/reflect\(normalize\(p\s*-\s*cameraPosition\)/);
    for(const [q,mode,value] of [['high','track',1],['medium','track',.65],['low','track',0],['high','aurora',0]]){
      updateSky('aurora',mode,false,q,6,500);
      assert.equal(shared.value,value);
    }
    updateSky('canyon','track',false,'high',6,500);
    assert.equal(shared.value,0);
    assert.equal(sea.geometry,original);
    assert.equal(scene.children.length,count);
  }finally{
    for(const obj of scene.children){if(obj.geometry!==box)obj.geometry?.dispose();obj.material?.dispose();}
    box.dispose();
  }
});
