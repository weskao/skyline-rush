import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createMeasuredCourseScenes } from '../src/measured-course-scenes.ts';

test('Monsoon live Low reduces trees and rain without rebuilding visible geometry or repeating uploads',()=>{
  const world=new THREE.Scene(), measured=createMeasuredCourseScenes(world);
  const figure=()=>{
    const root=world.getObjectByName('Monsoon Ruins race');
    const chunk=root.children.find(node=>node.visible&&node.name==='monsoon-course-chunk-ground');
    const thin=chunk.getObjectByName('monsoon-mixed-rainforest-canopy');
    const rain=chunk.getObjectByName('monsoon-animated-rain');
    return {chunk,thin,rain,attribute:rain.geometry.getAttribute('position')};
  };
  try{
    measured.update('monsoon-ruins',1200,3.6,false,'medium');
    const medium=figure(), trees=medium.thin.count, drops=medium.rain.geometry.drawRange.count;
    assert.ok(Number.isFinite(drops)&&drops>0);
    const road=medium.chunk.getObjectByName('monsoon-course-mud-road').geometry;
    measured.update('monsoon-ruins',1200,3.6,false,'low');
    const low=figure(), lowDrops=low.rain.geometry.drawRange.count;
    assert.equal(low.chunk,medium.chunk);
    assert.equal(low.thin,medium.thin);
    assert.equal(low.rain,medium.rain);
    assert.equal(low.chunk.getObjectByName('monsoon-course-mud-road').geometry,road);
    assert.ok(low.thin.count<trees*.5);
    assert.ok(lowDrops<drops*.66);
    const version=low.attribute.version;
    measured.update('monsoon-ruins',1200,3.6,false,'low');
    assert.equal(low.attribute.version,version,'identical race time and quality should not reupload rain');
    measured.update('monsoon-ruins',1200,3.6,false,'medium');
    assert.equal(low.thin.count,trees);
    assert.equal(low.rain.geometry.drawRange.count,drops);
    measured.update('monsoon-ruins',1200,3.6,true,'medium');
    assert.equal(low.rain.visible,false);
  }finally{measured.dispose();}
});
