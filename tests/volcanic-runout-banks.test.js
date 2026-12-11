import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { createVolcanicCrownRaceScene } from '../src/volcanic-crown-race-scene.ts';

test('Volcanic finish banks share the old runout draw and stay outside the road',()=>{
  const made=createVolcanicCrownRaceScene(new Scene());
  try{
    const tail=made.group.getObjectByName('road-runout');
    assert.equal(tail.children.length,5,'no extra runout draw');
    const bed=tail.getObjectByName('road-runout-bed');
    const deck=tail.getObjectByName('road-runout-deck');
    const g=bed.geometry, {finishBankStart:first}=g.userData;
    assert.equal(first,24,'keep the original bed vertices in the same batch');
    assert.equal(deck.geometry.attributes.position.count,24);
    assert.equal(bed.material.transparent,false);
    assert.equal(bed.material.vertexColors,true);
    assert.equal(bed.material.flatShading,true,'keep the caldera faces angular');
    assert.equal(g.attributes.color.count,g.attributes.position.count);
    const p=g.attributes.position, half=deck.geometry.parameters.width/2;
    let walls=0;
    for(let i=first;i<p.count;i++){
      assert.ok(Math.abs(p.getX(i))>half+7.5,'do not encroach on the road or rails');
      if(p.getX(i)<0 && p.getY(i)>12)walls++;
    }
    assert.ok(walls>24,'finish wall must be visible above the old bed');
    assert.ok(g.index.count/3<800,'bounded basalt shelf geometry');
  }finally{made.dispose();}
});
