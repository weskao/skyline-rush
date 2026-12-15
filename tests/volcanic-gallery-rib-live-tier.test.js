import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene, Vector3} from 'three';
import {createVolcanicCrownRaceScene} from '../src/volcanic-crown-race-scene.ts';
import {createVolcanicCrownChunk} from '../src/courses/volcanic-crown-scene.ts';
import {sampleVolcanicRoute,VOLCANIC_CROWN_EDGES} from '../src/courses/volcanic-crown.ts';

const right = (group, index) => group.getObjectByName('volcanic-ground-2-'+index).getObjectByName('right-terrain');
const attrs = ['position','normal','color'];
const arrays = mesh => attrs.map(name=>mesh.geometry.getAttribute(name).array);
const bytes = array => Buffer.from(array.buffer,array.byteOffset,array.byteLength);
const snapshot = mesh => arrays(mesh).map(a=>Buffer.from(bytes(a)));
for(const [start,index,steps] of [[4120,5,['high','low','low','medium','high','low']],[4550,6,['low','high','low','low']]]){
  test('Volcanic live owner keeps stock first-frame Low at '+start+' m',()=>{
    const scene=new Scene(), owner=createVolcanicCrownRaceScene(scene);
    const bank=right(owner.group,index),geo=bank.geometry;
    const baseline=createVolcanicCrownChunk('ground-2',index,'low');
    const original=snapshot(baseline.group.getObjectByName('right-terrain'));
    const detailed=snapshot(bank);
    const attributes=attrs.slice(0,2).map(n=>geo.getAttribute(n));
    const stockCount=baseline.group.getObjectByName('right-terrain').geometry.attributes.position.count;
    const detailCount=stockCount+(index===5?270:0);
    assert.equal(geo.attributes.position.count,detailCount);
    assert.equal(bank.geometry.index,null);
    assert.notDeepEqual(original,detailed);
    let previous;
    for(const tier of steps){
      owner.update(start,1.4,false,tier);
      const detail=tier!=='low';
      assert.equal(right(owner.group,index),bank);
      assert.equal(bank.geometry,geo);
      const buffers=snapshot(bank);
      const expected=detail?detailed:original;
      assert.deepEqual(buffers.map((x,i)=>x.subarray(0,expected[i].length)),expected);
      if(index===5) assert.deepEqual(geo.drawRange,{start:0,count:detail?detailCount:stockCount});
      if(index===5) assert.deepEqual(buffers.map((x,i)=>x.subarray(original[i].length)),
        detailed.map((x,i)=>x.subarray(original[i].length)));
      const versions=attributes.map(a=>a.version);
      if(previous) assert.deepEqual(versions,previous.versions.map(v=>v+Number(detail!==previous.detail)));
      if(previous && detail!==previous.detail)
        for(const a of attributes) assert.deepEqual(a.updateRanges.map(x=>x.count),Array(8).fill(108));
      else if(previous) for(const a of attributes)assert.deepEqual(a.updateRanges,[]);
      for(const a of attributes)a.clearUpdateRanges();
      previous={detail,versions};
    }
    owner.dispose();baseline.dispose();
    assert.equal(scene.children.length,0);
  });
}

test('Volcanic gallery curb ends below the shoulder and stays outside the road',()=>{
  const high=createVolcanicCrownChunk('ground-2',5,'high');
  const low=createVolcanicCrownChunk('ground-2',5,'low');
  try {
    const base=low.group.getObjectByName('right-terrain').geometry.attributes.position;
    const position=high.group.getObjectByName('right-terrain').geometry.attributes.position;
    const half=VOLCANIC_CROWN_EDGES.find(e=>e.id==='ground-2').width/2;
    const axes=Array.from({length:16},(_,i)=>{
      const {point,right,up}=sampleVolcanicRoute('ground-2',1224+4*i);
      return {point:new Vector3(...point),right:new Vector3(...right),up:new Vector3(...up),heights:[]};
    });
    for(let i=base.count;i<position.count;i++){
      const vertex=new Vector3().fromBufferAttribute(position,i);
      let nearest=axes[0];
      for(const axis of axes)
        if(axis.point.distanceToSquared(vertex)<nearest.point.distanceToSquared(vertex))nearest=axis;
      vertex.sub(nearest.point);
      const lateral=vertex.dot(nearest.right)-half;
      assert.ok(lateral>3.55&&lateral<5.23,'curb stays outside the driving strip');
      nearest.heights.push(vertex.dot(nearest.up));
    }
    assert.ok(axes.every(axis=>axis.heights.length>0));
    for(const end of [axes[0],axes.at(-1)])assert.ok(Math.max(...end.heights)<-2);
    assert.ok(Math.max(...axes[8].heights)>.55&&Math.max(...axes[8].heights)<.70);
  } finally {high.dispose();low.dispose();}
});
