import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDuneTempestVisualChunk } from '../src/courses/dune-tempest-chunk.ts';
import { DUNE_TEMPEST_RACE } from '../src/courses/dune-tempest-race.ts';
import { routeLength,sampleRoute } from '../src/course-route-frame.ts';

const sample = (edgeId, s) => ({
  edgeId, localS:s, point:[s*.5, 10 + s*.05, -s],
  forward:[0,0,-1], right:[1,0,0], up:[0,1,0], width:32, curvature:0,
});
const length = () => 1000;

test('real Three.js road, shoulders and hazardous footprints share one streamed group', () => {
  const parent = new THREE.Group();
  const visual = createDuneTempestVisualChunk(parent,'sunset-start',0,1000,length,sample,'low');
  assert.equal(parent.children.includes(visual.group),true);
  assert.ok(visual.group.getObjectByName('Dune road') instanceof THREE.Mesh);
  assert.ok(visual.group.getObjectByName('Dune shoulder') instanceof THREE.Mesh);
  assert.ok(visual.group.getObjectByName('Dune hazard sand-bowl-a') instanceof THREE.Mesh);
  const road = visual.group.getObjectByName('Dune road');
  assert.ok(road.geometry.getAttribute('position').count > 10);
  assert.equal(visual.group.getObjectByName('Dune hazard sand-bowl-a').geometry.parameters.radius,9.5);
  let disposed = 0;
  road.geometry.addEventListener('dispose', () => disposed++);
  visual.dispose();
  visual.dispose();
  assert.equal(disposed,1);
  assert.equal(parent.children.includes(visual.group),false);
});
test('an aerial shortcut has a real chasm rather than a solid sky bridge', () => {
  const parent = new THREE.Group();
  const mid = createDuneTempestVisualChunk(parent,'canyon-air-crossing',200,800,length,sample,'low');
  assert.equal(mid.group.getObjectByName('Dune road'), undefined);
  assert.equal(mid.group.getObjectByName('Dune shoulder'), undefined);
  mid.dispose();
  const landing = createDuneTempestVisualChunk(parent,'canyon-air-crossing',900,1000,length,sample,'low');
  assert.ok(landing.group.getObjectByName('Dune road') instanceof THREE.Mesh);
  landing.dispose();
});
test('stone arch geometry is 3D and sandstorm particle budgets respect motion preference', () => {
  const parent = new THREE.Group();
  const visual = createDuneTempestVisualChunk(parent,'stone-ring-corridor',450,600,length,sample,'medium');
  const arch = visual.group.getObjectByName('Dune landmark monumental-stone-ring');
  assert.ok(arch instanceof THREE.Group && arch.children.length === 1);
  const stone = arch.children[0];
  assert.ok(stone instanceof THREE.Mesh);
  stone.geometry.computeBoundingBox();
  const span = stone.geometry.boundingBox.getSize(new THREE.Vector3());
  assert.ok(span.x > 75 && span.y > 40 && span.z > 10);
  const dust = visual.group.getObjectByName('Dune sandstorm wall-on-horizon');
  assert.ok(dust instanceof THREE.Points);
  visual.update(3,'low',false);
  assert.equal(dust.geometry.drawRange.count,24);
  visual.update(4,'high',false);
  assert.equal(dust.geometry.drawRange.count,160);
  visual.update(5,'high',true);
  assert.equal(dust.geometry.drawRange.count,0);
  visual.dispose();
});

test('fall-a clears the existing 2.4m flyover plane without shrinking the ground footprint',()=>{
 const g=DUNE_TEMPEST_RACE.graph,id='rock-gate-descent',root=new THREE.Group();
 const stock=new THREE.DodecahedronGeometry(5.5,0);stock.computeBoundingBox();
 try {
  for(const q of ['low','medium','high']){
   const chunk=createDuneTempestVisualChunk(root,id,400,800,k=>routeLength(g,k),(k,s)=>sampleRoute(g,k,s),q);
   try{
    const geo=chunk.group.getObjectByName('Dune hazard fall-a').geometry;
    geo.computeBoundingBox();
    for(const axis of ['x','z']){
     assert.equal(geo.boundingBox.min[axis],stock.boundingBox.min[axis],q+' minimum ground extent');
     assert.equal(geo.boundingBox.max[axis],stock.boundingBox.max[axis],q+' maximum ground extent');
    }
    assert.ok(geo.boundingBox.max.y<=2.4+1e-6,q+' rendered apex rises '+geo.boundingBox.max.y.toFixed(3)+'m above the obstacle center');
   }finally{chunk.dispose();}
  }
 }finally{stock.dispose();}
});
