import assert from 'node:assert/strict';
import test from 'node:test';
import {BoxGeometry,Scene} from 'three';
import {createClassicBackdrop} from '../src/classic-backdrop.ts';

test('finite Aurora renders layered polar curtains on the existing sky sphere without affecting Low or selected weather',()=>{
  const scene=new Scene(), box=new BoxGeometry(1,1,1);
  const {sky,updateSky}=createClassicBackdrop(scene,box,()=>{});
  try{
    const count=scene.children.length, original=sky.geometry;
    assert.match(sky.material.fragmentShader,/atlasAuroraCurtain/);
    assert.match(sky.material.fragmentShader,/smoothstep\(0\.,/);
    const uniforms=sky.material.uniforms;
    for(const [id,preset,endless,q,value] of [
      ['aurora','track',false,'high',1],['aurora','track',false,'medium',.65],
      ['aurora','track',false,'low',0],['aurora','aurora',false,'high',0],
      ['aurora','track',true,'high',0],['frostbite-canyon','track',false,'high',0],
      ['coastal','aurora',false,'high',0],
    ]){
      updateSky(id,preset,endless,q,10,1030);
      assert.equal(uniforms.auroraCurtains.value,value);
    }
    updateSky('aurora','track',false,'high',0,3000);
    assert.equal(uniforms.time.value,0,'the renderer can keep an unchanging curtain for reduced motion');
    assert.equal(scene.children.length,count);
    assert.equal(sky.geometry,original);
    assert.equal(sky.material.depthWrite,false);
  }finally{
    for(const o of scene.children){o.geometry?.dispose();o.material?.dispose();}
    box.dispose();
  }
});

test('only the authored Aurora sky replaces generic golden cloud grain with low violet haze',()=>{
  const scene=new Scene(),box=new BoxGeometry(1,1,1);
  const {sky,sea,updateSky}=createClassicBackdrop(scene,box,()=>{});
  try {
    const originalNodes=[...scene.children];
    const uniform=sky.material.uniforms;
    assert.match(sky.material.fragmentShader,/bool auroraNight=auroraCurtains>0\.\s*&&\s*aurora>0\./);
    assert.match(sky.material.fragmentShader,/if \(auroraNight\) \{[^}]*horizonHaze[^}]*\} else if \(monsoonOvercast\)/s);
    for(const [id,preset,endless,q,curtain] of [
      ['aurora','track',false,'high',1],['aurora','track',false,'medium',.65],
      ['aurora','track',false,'low',0],['aurora','aurora',false,'high',0],
      ['aurora','track',true,'high',0],['monsoon-ruins','track',false,'high',0],
    ]){
      updateSky(id,preset,endless,q,41,6000);
      assert.equal(uniform.auroraCurtains.value,curtain,'the existing curtain signal stays intact');
      assert.equal(uniform.time.value,41);
    }
    assert.equal(sea.material.uniforms.auroraCurtains,uniform.auroraCurtains,'the lake still receives the same phase profile');
    assert.deepEqual(scene.children,originalNodes);
  }finally{
    for(const o of scene.children){o.geometry?.dispose();o.material?.dispose()}
    box.dispose();
  }
});
