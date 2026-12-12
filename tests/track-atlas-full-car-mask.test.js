import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Scene } from 'three';
import { countAvatarCoverage, measureOpaqueAvatarCoverage, measurePresentedAvatarCoverage, withoutRaceTraffic } from './fixtures/atlas-avatar-coverage.mjs';

test('full-car probe compares an isolated silhouette to depth-tested two-color passes', () => {
  const pixels = (...rgba) => Uint8Array.from(rgba.flatMap(rgb => [...rgb, 255]));
  const isolated = pixels([0,0,0], [200,200,200], [230,230,230], [255,255,255], [30,30,30]);
  const a = pixels([0,0,0], [20,200,20], [58,45,17], [140,70,40], [200,53,2]);
  const b = pixels([255,240,255], [220,20,220], [58,45,17], [130,80,40], [2,4,200]);
  assert.deepEqual(countAvatarCoverage(isolated, a, b), { expected:3, visible:1, missing:2 });
  assert.deepEqual(countAvatarCoverage(isolated, a, a), { expected:3, visible:0, missing:3 });
  assert.throws(() => countAvatarCoverage(isolated, a.subarray(0, 4), b), RangeError);
});

test('optional scenery-only probe hides road traffic only while capturing the mask', () => {
  const scene=new Scene(), traffic=new Group(), scenery=new Group();
  traffic.name='Traffic';scenery.name='Dune terrain';
  scene.add(traffic,scenery);
  const measure=()=>[traffic.visible,scenery.visible];
  assert.deepEqual(withoutRaceTraffic(scene,measure),[false,true]);
  assert.equal(traffic.visible,true);
  const error=new Error('readback failed');
  assert.throws(()=>withoutRaceTraffic(scene,()=>{throw error}),error);
  assert.equal(traffic.visible,true);
  traffic.visible=false;
  withoutRaceTraffic(scene,measure);
  assert.equal(traffic.visible,false);
});


test('opaque scene probe excludes non-depth VFX, not solid scene blockers, and restores state on failure',()=>{
  const scene=new Scene();
  const geo=new BoxGeometry(), body=new Mesh(geo,new MeshBasicMaterial());
  const wall=new Mesh(geo,new MeshBasicMaterial());
  const jet=new Mesh(geo,new MeshBasicMaterial({transparent:true,depthWrite:false}));
  scene.add(body,wall,jet);
  const error=new Error('render failed');
  let rendered=0;
  const lens={uniforms:{pressure:{value:1},boost:{value:.5},impact:{value:.2}}};
  const bloom={enabled:true,renderTargetsHorizontal:[]};
  const composer={
    passes:[lens,bloom],
    renderer:{getDrawingBufferSize:v=>v.set(1,1),getContext:()=>({readPixels:(...args)=>args.at(-1).fill(255)})},
    render(){
      assert.equal(bloom.enabled,false);
      assert.ok(Object.values(lens.uniforms).every(u=>u.value===0));
      assert.equal(jet.visible,false,'particle does not participate in the depth mask');
      assert.equal(wall.visible,rendered>0,'wall remains in color comparisons, not isolated silhouette');
      if(++rendered===2)throw error;
    },
  };
  assert.throws(()=>measureOpaqueAvatarCoverage(composer,scene,body),error);
  assert.equal(wall.visible,true);assert.equal(jet.visible,true);
  assert.equal(bloom.enabled,true);
  assert.deepEqual(Object.values(lens.uniforms).map(u=>u.value),[1,.5,.2]);
  for(const o of [body,wall,jet])o.material.dispose();
  geo.dispose();
});

test('a review screenshot is presented with the normal materials after depth colors',()=>{
  const scene=new Scene(), geo=new BoxGeometry(), body=new Mesh(geo,new MeshBasicMaterial());
  scene.add(body);
  const bodyMaterial=body.material, rendered=[];
  const composer={
    passes:[],
    renderer:{getDrawingBufferSize:v=>v.set(1,1),getContext:()=>({readPixels:(...args)=>args.at(-1).fill(255)})},
    render(){rendered.push(body.material);},
  };
  try{
    assert.deepEqual(measurePresentedAvatarCoverage(composer,scene,body),{expected:1,visible:0,missing:1});
    assert.equal(rendered.length,4);
    assert.ok(rendered.slice(0,3).every(material=>material!==bodyMaterial));
    assert.equal(rendered.at(-1),bodyMaterial);
  }finally{bodyMaterial.dispose();geo.dispose();}
});
