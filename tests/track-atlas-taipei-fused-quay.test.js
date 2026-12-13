import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, ShaderLib } from 'three';
import { createWorldTourScene } from '../src/world-tour-scene.js';
import { createTaipeiReturnLandGeometry } from '../src/taipei-daylight-ground.ts';
import * as river from '../src/taipei-riverbank.ts';
import { addTaipeiReturnLand } from "../src/taipei-quay-index.ts";

test('detailed quay and dry left land use original vertices and one cached runtime geometry',()=>{
  assert.equal(typeof river.createTaipeiQuayWithReturnLand,'function');
  const old=river.createTaipeiRiverGeometry();
  const land=createTaipeiReturnLandGeometry();
  const {geometry,ranges,detailedRanges}=river.createTaipeiQuayWithReturnLand();
  try{
    const n=old.geometry.attributes.position.count;
    assert.deepEqual(ranges,old.ranges);
    assert.deepEqual(geometry.index.array.slice(0,old.geometry.index.count),old.geometry.index.array);
    for(const key of ['position','color','normal']){
      const data=geometry.getAttribute(key);
      assert.deepEqual(data.array.slice(0,n*3),old.geometry.getAttribute(key).array);
      assert.deepEqual(data.array.slice(n*3),land.getAttribute(key).array);
    }
    assert.equal(detailedRanges[0],old.geometry.index.count);
    const detailStart=Math.floor((8870-40-7040-480)/24);
    assert.equal(detailedRanges[detailStart],old.geometry.index.count);
    assert.equal(detailedRanges.at(-1)-detailedRanges[0],old.geometry.index.count-old.ranges[detailStart]+land.index.count);
    assert.equal(geometry.groups.length,0);
    const extra=geometry.getAttribute('riverCode');
    for(let i=n;i<extra.count;i++)assert.equal(extra.getZ(i),8);
    assert.ok(geometry.index.array.byteLength-old.geometry.index.array.byteLength<30_000);
  }finally{old.geometry.dispose();land.dispose();geometry.dispose();}
});

test('switching quality only changes which contiguous indices are drawn, no second draw or GPU teardown',()=>{
  const scene=new Scene(),tour=createWorldTourScene(scene);
  try{
    tour.update('taipei',9560,'high');
    const quay=scene.getObjectByName(river.TAIPEI_RIVER_NAME);
    assert.ok(quay?.visible && !Array.isArray(quay.material));
    assert.equal(scene.getObjectByName('Taipei riverside land frontage'),undefined);
    const geo=quay.geometry,material=quay.material,detailed=geo.drawRange.start;
    const gpuIndex=geo.index,indexVersion=gpuIndex.version;
    let disposed=0;geo.addEventListener('dispose',()=>disposed++);
    const shader={vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}};
    material.onBeforeCompile(shader,undefined);
    assert.match(shader.fragmentShader,/taipeiRiverV.z>7.5\)roughnessFactor=.95/);
    assert.match(shader.fragmentShader,/taipeiRiverV.z>7.5\)metalnessFactor=0./);
    tour.update('taipei',9560,'low');
    assert.ok(geo.drawRange.start<detailed);
    assert.strictEqual(quay.geometry,geo);
    tour.update('taipei',9560,'medium');
    assert.equal(geo.drawRange.start,detailed);
    assert.strictEqual(quay.material,material);
    assert.strictEqual(geo.index,gpuIndex);
    assert.equal(gpuIndex.version,indexVersion,'quality switches do not upload another index buffer');
    assert.equal(disposed,0);
    tour.update('cosmic',9560,'high');
    assert.equal(disposed,1);
  }finally{tour.dispose();}
});

test('removing the unreachable detailed prefix keeps every rendered tile index exact',()=>{
  const full=addTaipeiReturnLand(river.createTaipeiRiverGeometry(),7040,24,0);
  const compact=river.createTaipeiQuayWithReturnLand();
  try {
    const first=Math.floor((8870-40-7040-480)/24);
    const a=full.geometry.index.array,b=compact.geometry.index.array;
    assert.ok(b.byteLength<a.byteLength-15_000);
    assert.deepEqual(compact.ranges,full.ranges);
    for(let i=first;i<compact.detailedRanges.length-1;i++){
      const original=a.subarray(full.detailedRanges[i],full.detailedRanges[i+1]);
      const optimized=b.subarray(compact.detailedRanges[i],compact.detailedRanges[i+1]);
      assert.deepEqual(optimized,original,`detailed tile ${i}`);
    }
  } finally { full.geometry.dispose();compact.geometry.dispose(); }
});
