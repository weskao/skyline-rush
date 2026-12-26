import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStormlineRaceScene } from '../src/stormline-megacity-race-scene.ts';
import { stormlineFrame } from '../src/courses/stormline-megacity-race.ts';
import { sampleStormlineRoad, stormlineRoadLength } from '../src/courses/stormline-course-graph.ts';

test('Stormline flood-street has a single opaque bank-and-water batch beyond the driving corridor',()=>{
  const scene=new THREE.Scene(), race=createStormlineRaceScene(scene);
  try{
    race.update(2540,17,false,'high');
    const mesh=race.group.getObjectByName('Stormline floodway · banks and water');
    assert.ok(mesh?.isMesh&&mesh.visible);
    const g=mesh.geometry,p=g.getAttribute('position'), flow=g.getAttribute('stormlineFloodFlow'), colors=g.getAttribute('color');
    assert.ok(mesh.material.depthWrite&&!mesh.material.transparent);
    assert.equal(g.groups.length,0);
    assert.equal(flow.count,p.count);
    assert.equal(colors.count,p.count);
    assert.ok(g.index.count/3<2600,'one streamable low-poly batch');
    const length=stormlineRoadLength('flood-street');
    const around=Array.from({length:Math.floor(length/8)+1},(_,i)=>({s:i*8,...sampleStormlineRoad('flood-street',i*8)}));
    const {from,outletFrom}=g.userData.rightBank;
    let floors=0, caps=0;
    for(let i=0;i<p.count;i++){
      const v=[p.getX(i),p.getY(i),p.getZ(i)];
      const a=around.reduce((near,f)=>Math.hypot(f.point[0]-v[0],f.point[2]-v[2])<Math.hypot(near.point[0]-v[0],near.point[2]-v[2])?f:near);
      const lane=(v[0]-a.point[0])*a.right[0]+(v[2]-a.point[2])*a.right[2];
      const side=i>=from&&i<outletFrom?1:-1;
      assert.ok(lane*side>15,`bank and water remain outside the driving edge, each on its own side: ${i-from} ${lane}`);
      if(flow.getX(i)>.8&&v[1]<.08&&v[1]>-.25)floors++;
      if(flow.getX(i)===0&&v[1]>2)caps++;
    }
    assert.ok(floors>100&&caps>100,'lowered water and rising bank are real surfaces');
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>'};
    mesh.material.onBeforeCompile(shader,undefined);
    const clock=shader.uniforms.atlasFloodClock;
    assert.equal(clock?.value,17);
    race.update(2540,29,true,'high');
    assert.equal(clock.value,0);
    assert.equal(mesh.geometry,g);
    race.update(10400,32,false,'high');
    assert.equal(mesh.visible,false);
    assert.ok(stormlineFrame(2540).point.z<0);
  }finally{race.dispose();}
  assert.equal(scene.children.length,0);
});

test('the two Stormline waterline ends have an opaque throat under a raised concrete header',()=>{
  const scene=new THREE.Scene(),race=createStormlineRaceScene(scene);
  try{
    race.update(2450,2,false,'medium');
    const g=race.group.getObjectByName('Stormline floodway · banks and water').geometry;
    const p=g.getAttribute('position'),flow=g.getAttribute('stormlineFloodFlow');
    const ranges=g.userData.floodMouths;
    assert.equal(ranges?.length,2);
    for(const {from,to,depth} of ranges){
      const heights=Array.from({length:to-from},(_,i)=>p.getY(from+i));
      assert.ok(Math.min(...heights)<.02&&Math.max(...heights)>2.7);
      assert.ok(depth>1.1,'the open gate has a recessed inner throat');
      for(let i=from;i<to;i++)assert.equal(flow.getX(i),0,'the concrete return is never animated as water');
    }
  }finally{race.dispose();}
});


test('Stormline catch basins reuse the opaque batch and Low omits only optional enhancement faces',()=>{
  const scene=new THREE.Scene(), race=createStormlineRaceScene(scene);
  try{
    race.update(2440,31,false,'high');
    const mesh=race.group.getObjectByName('Stormline floodway · banks and water');
    const g=mesh.geometry, p=g.attributes.position, f=g.attributes.stormlineFloodFlow;
    const basins=g.userData.catchBasins;
    assert.equal(basins.length,9);
    for(const {s,from,to} of basins){
      const {point,right}=sampleStormlineRoad('flood-street',s);
      assert.equal(to-from,28);
      for(let i=from;i<to;i++){
        const offset=-(p.getX(i)-point[0])*right[0]-(p.getZ(i)-point[2])*right[2];
        assert.ok(offset>=17.3 && offset<=19);
        assert.ok(p.getY(i)>1.05 && p.getY(i)<1.2);
        assert.equal(f.getX(i),0);
      }
    }
    assert.equal(g.groups.length,0);
    assert.ok(g.index.count/3<2600);
    race.update(2440,31,false,'low');
    assert.strictEqual(mesh.geometry,g);
    const ribs=g.userData.retainingRibs;
    const ribIndices=ribs.reduce((sum,rib)=>sum+rib.lastIndex-rib.firstIndex,0);
    assert.equal(ribIndices,72*3);
    const {firstIndex,lastIndex}=g.userData.rightBank;
    assert.equal(lastIndex,g.index.count);
    assert.equal(g.drawRange.count,firstIndex-126*3-ribIndices);
    assert.equal(ribs[0].firstIndex,g.drawRange.count+126*3);
    race.update(2440,31,false,'high');
    assert.equal(g.drawRange.count,g.index.count);
  }finally{race.dispose();}
});

test('the outside flood-control slope has continuous dry-to-wet concrete coordinates in its original mesh',()=>{
  const scene=new THREE.Scene(), race=createStormlineRaceScene(scene);
  try {
    race.update(2480,9,true,'high');
    const mesh=race.group.getObjectByName('Stormline floodway · banks and water');
    const g=mesh.geometry, p=g.attributes.position, f=g.attributes.stormlineFloodFlow;
    const rows=[];
    for(let i=0;i<f.count;i++){
      if(f.getX(i)!==-1)continue;
      const s=f.getY(i), {point,right}=sampleStormlineRoad('flood-street',s);
      const side=-(p.getX(i)-point[0])*right[0]-(p.getZ(i)-point[2])*right[2];
      assert.ok(side>24,'do not put a finish layer on the road or its inner barrier');
      rows.push([s,f.getZ(i),p.getY(i)]);
    }
    assert.ok(rows.length>220,'the outside concrete slab must have independent wet-slope UVs');
    for(let i=0;i<rows.length;i+=2){
      const [low,high]=[rows[i],rows[i+1]];
      assert.deepEqual([low[0],low[1],high[1]],[high[0],0,1]);
      assert.ok(low[2]<0 && high[2]>1.59);
      assert.ok(i===0||low[0]>rows[i-2][0]);
    }
    const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>'};
    mesh.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/vStormlineFloodFlow\.x\s*<\s*-\.5/);
    assert.match(shader.fragmentShader,/stormlineConcreteJoint/);
    assert.equal(shader.uniforms.atlasFloodClock.value,0,'no motion is needed to read static concrete joints');
    assert.equal(g.groups.length,0);
    race.update(2480,22,false,'low');
    assert.equal(shader.uniforms.atlasFloodMotion.value,0,'low retains the existing bank appearance');
    assert.strictEqual(mesh.geometry,g);
  }finally{race.dispose();}
});


test('amber coping markers are shader-only on the dry road-facing floodwall and stable in reduced motion', () => {
  const scene = new THREE.Scene(), race = createStormlineRaceScene(scene);
  try {
    race.update(2480, 17, true, 'high');
    const mesh = race.group.getObjectByName('Stormline floodway · banks and water');
    const g = mesh.geometry, p = g.getAttribute('position'), flow = g.getAttribute('stormlineFloodFlow');
    const mask = g.getAttribute('stormlineFloodNearCoping');
    assert.ok(mask?.normalized && mask.array instanceof Uint8Array);
    assert.equal(mask.count, p.count);
    const stripCount = 2 * Math.ceil(stormlineRoadLength('flood-street') / 11); // the bank starts one row past the corner
    for (let i = 0; i < mask.count; i++) {
      assert.equal(mask.getX(i), i < stripCount ? 1 : 0);
      if (i < stripCount) assert.equal(flow.getX(i), 0, 'no markers on water or wet outer slope');
    }
    const shader = { uniforms:{}, vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>' };
    mesh.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/stormlineCopingInset/);
    assert.match(shader.fragmentShader,/stormlineCopingMarker/);
    assert.equal(shader.uniforms.atlasFloodClock.value, 0);
    assert.equal(shader.uniforms.atlasFloodMotion.value, 1);
    assert.equal(g.groups.length, 0);
    race.update(2480, 10, false, 'medium');
    assert.equal(shader.uniforms.atlasFloodMotion.value, .6);
    race.update(2480, 20, false, 'low');
    assert.equal(shader.uniforms.atlasFloodMotion.value, 0);
    assert.equal(mesh.geometry, g);
  } finally { race.dispose(); }
});
