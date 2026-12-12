import assert from 'node:assert/strict';
import test from 'node:test';
import {MeshStandardMaterial,Scene} from 'three';
import {monsoonTerrainMesh,setMonsoonDrainQuality} from '../src/courses/monsoon-terrain-mesh.ts';
import {createMonsoonRuinsRaceScene} from '../src/monsoon-ruins-race-scene.ts';

const paint={mud:'#595a43',jungle:'#244e36'};
test('only new verge accents are removed at distance, leaving old drains and base geometry in the same draw',()=>{
  const material=new MeshStandardMaterial();
  const bank=monsoonTerrainMesh(480,720,-1,material,paint,true);
  const g=bank.geometry;
  try{
    const vertex=g.attributes.position,index=g.index;
    const oldDetail=g.userData.entryUnderstory[0].firstFace*3;
    assert.ok(oldDetail>g.userData.drainFirstIndex);
    setMonsoonDrainQuality([bank],true,false);
    assert.equal(g.drawRange.count,oldDetail,'exclude the decoration tail and preserve drains');
    setMonsoonDrainQuality([bank],true,true);
    assert.equal(g.drawRange.count,Infinity,'restore at close range');
    setMonsoonDrainQuality([bank],false,false);
    assert.equal(g.drawRange.count,g.userData.drainFirstIndex);
    assert.equal(g.attributes.position,vertex);
    assert.equal(g.index,index);
  }finally{g.dispose();material.dispose();}
});
test('the race scene supplies the bank detail boundary independently of foliage LOD',()=>{
  const scene=createMonsoonRuinsRaceScene(new Scene());
  try{
    let court;
    scene.group.traverse(o=>{
      if(o.geometry?.userData.courtyardApproach?.[0]?.station===5038)court=o;
    });
    assert.ok(court);
    scene.update(5020,2,false,'high');
    assert.ok(court.parent.visible);
    assert.equal(court.geometry.drawRange.count,Infinity);
    scene.update(4080,2,false,'high');
    assert.ok(court.parent.visible,'the bank itself still draws when looked at from farther away');
    assert.equal(court.geometry.drawRange.count,court.geometry.userData.courtyardApproach[0].firstFace*3);
    scene.update(5020,2,false,'high');
    assert.equal(court.geometry.drawRange.count,Infinity);
  }finally{scene.dispose();}
});
