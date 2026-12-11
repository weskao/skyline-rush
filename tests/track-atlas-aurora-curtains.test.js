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

test('finite Aurora uses a multi-crest silhouette in the one existing distant peak batch',()=>{
  const scene=new Scene(),box=new BoxGeometry(1,1,1);
  const world=createClassicBackdrop(scene,box,()=>{}), mountain=world.mountains;
  const original=mountain.geometry, nodes=scene.children.length;
  try{
    world.updateSky('aurora','track',false,'high',0,1120);
    const profile=mountain.geometry;
    assert.notEqual(profile,original,'the one-point stock cone is inadequate for the reference ridges');
    const raw=profile.attributes.position;const crests=new Set();
    for(let i=0;i<raw.count;i++) if(raw.getY(i)>.24)crests.add(raw.getX(i).toFixed(4));
    assert.ok(crests.size>=3,'several separate crest silhouettes rather than one apex');
    assert.equal(mountain.count,30);
    assert.equal(scene.children.length,nodes,'reuse the same instanced draw');
    assert.ok(profile.index.count/3<=34,'the complete extra peak bank stays within a small triangle allowance');
    world.updateSky('aurora','track',false,'medium',10,7760);
    assert.equal(mountain.geometry,profile,'no replacement or pop on re-entry or valid quality switch');
    for(const [id,preset,endless,quality] of [['aurora','track',false,'low'],['aurora','track',true,'high'],
      ['aurora','aurora',false,'high'],['canyon','track',false,'low']]){
      world.updateSky(id,preset,endless,quality,10,7760);
      assert.equal(mountain.geometry,original,'alternate modes keep the old distant geometry');
    }
    world.updateSky('canyon','track',false,'high',10,7760);
    const mesas=mountain.geometry;
    assert.notEqual(mesas,original,'Canyon now has its own detailed distant mesas');
    assert.notEqual(mesas,profile,'Canyon does not replace or reuse the Aurora ridge shape');
    world.updateSky('aurora','track',false,'high',10,1120);
    assert.equal(mountain.geometry,profile,'returning to Aurora restores the original detailed ridge');
    world.updateSky('canyon','track',false,'low',10,7760);
    assert.equal(mountain.geometry,original,'Canyon Low returns to the legacy mip geometry');
    const disposed=[];
    profile.addEventListener('dispose',()=>disposed.push('Aurora'));
    mesas.addEventListener('dispose',()=>disposed.push('Canyon'));
    world.disposeInactiveMountainGeometry();
    assert.deepEqual(disposed,['Aurora','Canyon'],'both inactive geometries are released on teardown');
  }finally{
    for(const o of scene.children){o.geometry?.dispose();o.material?.dispose()}
    box.dispose();
  }
});
