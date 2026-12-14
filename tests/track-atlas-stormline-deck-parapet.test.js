import test from 'node:test';
import assert from 'node:assert/strict';
import {Mesh,LineSegments,Vector3,Scene} from 'three';
import {createStormlineChunk} from '../src/courses/stormline-scenery.ts';
import {stormlineDeckParapetGeometry} from '../src/courses/stormline-deck-parapet.ts';
import {sampleStormlineRoad} from '../src/courses/stormline-course-graph.ts';
import {createStormlineRaceScene} from '../src/stormline-megacity-race-scene.ts';

test('service district uses an opaque parapet instead of the old line, with Low restoring the line',()=>{
  for(const id of ['downcity-s','hairpin-east']){
    const chunk=createStormlineChunk(id,240,480,sampleStormlineRoad,'high');
    const low=createStormlineChunk(id,240,480,sampleStormlineRoad,'low');
    try {
      const parapet=chunk.group.getObjectByName(`stormline:deck-parapet:${id}`);
      const line=chunk.group.getObjectByName(`stormline:kerb-rails:${id}`);
      assert.ok(parapet instanceof Mesh&&parapet.visible);
      assert.ok(line instanceof LineSegments&&!line.visible);
      assert.ok(!parapet.material.transparent&&parapet.material.depthWrite);
      assert.ok(parapet.geometry.attributes.color.count===parapet.geometry.attributes.position.count);
      assert.ok(parapet.geometry.index.count/3<1900);
      assert.equal(low.group.getObjectByName(`stormline:deck-parapet:${id}`),undefined);
      assert.ok(low.group.getObjectByName(`stormline:kerb-rails:${id}`).visible);
      chunk.setSubstationLow(true);
      assert.ok(line.visible&&!parapet.visible);
      chunk.setSubstationLow(false);
      assert.ok(!line.visible&&parapet.visible);
    } finally {chunk.dispose();low.dispose();}
  }
  const outside=createStormlineChunk('night-start',0,240,sampleStormlineRoad,'high');
  try{assert.equal(outside.group.getObjectByName('stormline:deck-parapet:night-start'),undefined);}
  finally {outside.dispose();}
});

test('parapet sections are outside the swept road width and match both sides at chunk seams',()=>{
  for(const id of ['downcity-s','hairpin-east']){
    const width=22, a=stormlineDeckParapetGeometry(id,240,480,width,sampleStormlineRoad);
    const b=stormlineDeckParapetGeometry(id,480,720,width,sampleStormlineRoad);
    const p=a.attributes.position, q=b.attributes.position, f=sampleStormlineRoad(id,480);
    const ring=9, sideCount=p.count/2, point=new Vector3(...f.point), right=new Vector3(...f.right);
    const up=new Vector3(...f.up);
    try{
      for(const side of [0,1])for(let j=0;j<ring;j++){
        const last=new Vector3().fromBufferAttribute(p,(side+1)*sideCount-ring+j);
        const first=new Vector3().fromBufferAttribute(q,side*(q.count/2)+j);
        assert.deepEqual(last.toArray(),first.toArray());
        const local=last.sub(point);
        assert.ok(Math.abs(local.dot(right))>width/2+.06);
        assert.ok(local.dot(up)>-.15&&local.dot(up)<1.02);
      }
    }finally{a.dispose();b.dispose();}
  }
});

test('switching the actual Stormline race quality restores the original rail without remounting',()=>{
  const scene=new Scene(), runtime=createStormlineRaceScene(scene);
  const pair=()=>{
    const object=scene.getObjectByName('stormline:deck-parapet:downcity-s');
    return {object,legacy:object.parent.getObjectByName('stormline:kerb-rails:downcity-s')};
  };
  try{
    runtime.update(7800,0,true,'high');
    const {object,legacy}=pair();
    assert.ok(object.visible&&!legacy.visible);
    runtime.update(7800,0,true,'low');
    assert.equal(pair().object,object);
    assert.ok(!object.visible&&legacy.visible);
    runtime.update(7800,0,true,'medium');
    assert.ok(object.visible&&!legacy.visible);
  }finally{runtime.dispose();}
});

test('straight steel segments collapse without changing the nine-point cross-section or color',()=>{
  const sampler=(_edge,dist)=>({point:[dist,0,0],right:[0,0,1],up:[0,1,0]});
  const geometry=stormlineDeckParapetGeometry('hairpin-east',0,240,22,sampler);
  try{
    const pos=geometry.attributes.position, color=geometry.attributes.color;
    assert.equal(pos.count,72,'keep terminal rings and nearby normal-transition rings');
    assert.equal(geometry.index.count/3,96);
    for(let start=0;start<72;start+=36){
      for(let j=0;j<9;j++){
        const k=start+j,last=k+27;
        assert.equal(pos.getX(k),0);
        assert.equal(pos.getX(last),240);
        assert.equal(pos.getY(k),pos.getY(last));
        assert.equal(pos.getZ(k),pos.getZ(last));
        assert.deepEqual(new Vector3().fromBufferAttribute(color,k),new Vector3().fromBufferAttribute(color,last));
      }
    }
  }finally{geometry.dispose();}
});

test('a real straight tail submits fewer steel faces while a hairpin keeps bends',()=>{
  const tail=stormlineDeckParapetGeometry('hairpin-east',1650,1750,22,sampleStormlineRoad);
  const curve=stormlineDeckParapetGeometry('hairpin-east',480,720,22,sampleStormlineRoad);
  try{
    assert.ok(tail.index.count/3<=96,'collapse flat straight rows into long quads');
    assert.ok(curve.index.count/3>=640,'hairpin retains actual curvature');
  }finally{tail.dispose();curve.dispose();}
});
