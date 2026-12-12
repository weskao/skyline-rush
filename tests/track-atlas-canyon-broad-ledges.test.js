import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { createCanyonCliffGeometry } from '../src/canyon-escarpment.ts';
import { createClassicTrackScenery } from '../src/classic-track-scenery.ts';

function footprint(points) {
  return ['x','z'].map(k=>Math.max(...points.map(p=>p[k]))-Math.min(...points.map(p=>p[k])));
}

test('Canyon sandstone has broad upper ledges instead of narrowing to identical towers',()=>{
  const scenery=createClassicTrackScenery(new Scene());
  const near=scenery.groups.canyon.children[0].geometry;
  const far=createCanyonCliffGeometry();
  try{
    for(const [geometry,faces,floor,top] of [[near,53,-.49,.49],[far,80,-.11,.94]]){
      assert.equal(geometry.index.count/3,faces);
      const position=geometry.attributes.position;
      const vertices=Array.from({length:position.count},(_,i)=>new Vector3().fromBufferAttribute(position,i));
      const base=footprint(vertices.filter(v=>v.y<floor)), plateau=footprint(vertices.filter(v=>v.y>top));
      for(let i=0;i<2;i++)assert.ok(plateau[i]/base[i]>.58 && plateau[i]/base[i]<.82,'upper rock must read as a shelf, not a cone');
      assert.ok(vertices.every(v=>Math.abs(v.x)<.63&&Math.abs(v.z)<.63),'preserve the previous roadside clearance envelope');
    }
    assert.equal(scenery.groups.canyon.children.length,4,'reuse the four existing passes');
  }finally{far.dispose();scenery.dispose();}
});
