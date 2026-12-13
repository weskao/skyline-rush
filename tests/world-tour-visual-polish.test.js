import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RACE_TRACKS } from '../src/game.js';
import { createWorldTourScene,WORLD_THEMES,detailPlan } from '../src/world-tour-scene.js';
import { createSceneryKit,SCENERY_CHUNK_METRES,SCENERY_KINDS } from '../src/world-tour-scenery.js';
import { solidParts } from '../src/world-tour-solid-parts.js';
import { trackPoint } from '../src/track-paths.ts';

const ids=['taipei','tokyo','alpine','coastal','cosmic'];
test('five worlds show no central emissive asphalt or shared placeholder scenery',()=>{
  const scene=new THREE.Scene(),renderer=createWorldTourScene(scene);
  const root=scene.getObjectByName('World Tour authored scenery');
  for(const id of ids){
    renderer.update(id,1575,'high',RACE_TRACKS[id].sections,3,false);
    const road=root.children.find(mesh=>mesh.isMesh&&mesh.geometry.isBufferGeometry&&mesh.geometry.index);
    assert.ok(road);
    assert.ok(road.material.roughness>=.85,id+' should have nonreflective asphalt');
    assert.ok(road.material.metalness<=.06,id+' should have nonmetallic asphalt');
    assert.ok(WORLD_THEMES[id].warmth<=.1,id+' must not have a front-facing warm glare');
    const scenery=root.getObjectByName('Distance-anchored continuous scenery');
    const chunks=scenery.children.filter(child=>child.name.startsWith('world-tour-'+id+'-chunk-'));
    assert.ok(chunks.length>=10&&chunks.length<=16,id+' streams a bounded set of chunks');
    assert.ok(chunks.some(chunk=>chunk.children.some(child=>SCENERY_KINDS[id].includes(child.name))),id+' should have authored roadside assets');
  }
  renderer.dispose();
});
test('persistent roadside props do not teleport or recreate on 12-m road rebuild boundaries',()=>{
  const scene=new THREE.Scene(),renderer=createWorldTourScene(scene);
  const root=scene.getObjectByName('World Tour authored scenery');
  for(const id of ids){
    const secs=RACE_TRACKS[id].sections;
    renderer.update(id,1439.95,'high',secs,1,true);
    const layer=root.getObjectByName('Distance-anchored continuous scenery');
    // First chunk from 11 ahead that holds props (a landmark plaza may empty
    // one); every one of them stays streamed across the 1440 m boundary.
    const prop=c=>SCENERY_KINDS[id].includes(c.name)&&c.userData.batched;
    const chunk=[11,12,13,14,15,16].map(n=>layer.getObjectByName('world-tour-'+id+'-chunk-'+n))
      .find(c=>c?.children.some(prop));
    assert.ok(chunk,id+' has a persistent chunk');
    const first=chunk.children.find(prop);
    assert.ok(first,id+' has authored props');
    root.updateMatrixWorld(true);
    const before=new THREE.Vector3();first.getWorldPosition(before);
    renderer.update(id,1440.06,'high',secs,1.01,true);
    assert.equal(layer.getObjectByName(chunk.name),chunk,id+' must preserve existing chunk objects');
    root.updateMatrixWorld(true);
    const after=new THREE.Vector3();first.getWorldPosition(after);
    assert.ok(before.distanceTo(after)<.6,id+' scenery should shift smoothly with car');
    const streamedChunks=layer.children.filter(child=>Number.isInteger(child.userData.chunkIndex));
    assert.ok(streamedChunks.length<=16,id+' may not leak accumulated chunks');
  }
  renderer.dispose();
});
test('alpine cliff geometry joins exactly at 120 metre chunk edges',()=>{
  const kit=createSceneryKit();
  const left=kit.terrain('alpine',10),right=kit.terrain('alpine',11);
  assert.ok(left&&right);
  for(let side=0;side<2;side++){
    const previous=left.children[side].geometry,next=right.children[side].geometry;
    const a=previous.attributes.position,b=next.attributes.position;
    assert.equal(previous.userData.baseTerrainVertices,next.userData.baseTerrainVertices);
    assert.ok(previous.userData.baseTerrainVertices>=4 && previous.userData.baseTerrainVertices<=a.count);
    for(let k=0;k<4;k++){
      // Roadside masonry is appended after the continuous sculpted terrain.
      const i=previous.userData.baseTerrainVertices-4+k;
      for(const component of ['X','Y','Z']){
        assert.ok(Math.abs(a['get'+component](i)-b['get'+component](k))<.001,
          'terrain '+side+' '+component+' must meet seamlessly');
      }
    }
  }
  kit.dispose();
});

test('medium World Tour scenery streams fewer chunks than high and more than low',()=>{
  const scene=new THREE.Scene(),renderer=createWorldTourScene(scene);
  const root=scene.getObjectByName('World Tour authored scenery');
  const layer=root.getObjectByName('Distance-anchored continuous scenery');
  try {
    for(const id of ids){
      const sections=RACE_TRACKS[id].sections;
      const count=quality=>{
        renderer.update(id,1575,quality,sections,1,true);
        return layer.children.filter(node=>node.name.startsWith('world-tour-'+id+'-chunk-')).length;
      };
      const high=count('high'),medium=count('medium'),low=count('low');
      assert.ok(low<medium&&medium<high,
        id+' expected low < medium < high streaming budgets, got '+[low,medium,high].join('/'));
    }
  } finally {renderer.dispose();}
});

test('World Tour asphalt uses restrained destination-specific PBR under every quality tier',()=>{
  const expected={
    taipei: { roughness:.93,metalness:.02 },
    tokyo: { roughness:.86,metalness:.045 },
    alpine: { roughness:.97,metalness:.01 },
    coastal: { roughness:.90,metalness:.018 },
    cosmic: { roughness:.88,metalness:.055 },
  };
  const scene=new THREE.Scene(),visual=createWorldTourScene(scene);
  const road=scene.getObjectByName('World Tour authored scenery').children
    .find(node=>node.isMesh&&node.geometry?.index);
  assert.ok(road);
  try {
    for(const [id,material] of Object.entries(expected)){
      for(const quality of ['low','medium','high']){
        visual.update(id,1500,quality,RACE_TRACKS[id].sections,1,true);
        assert.equal(road.material.roughness,material.roughness,`${id}/${quality} roughness`);
        assert.equal(road.material.metalness,material.metalness,`${id}/${quality} metalness`);
        assert.ok(road.material.roughness>=.85&&road.material.metalness<=.06,
          id+' preserves readable non-mirror asphalt');
      }
    }
    assert.ok(expected.tokyo.roughness<expected.alpine.roughness,
      'Tokyo rain-damp satin must be subtler than a mirror while Alpine stays matte');
  } finally { visual.dispose(); }
});

test('Coastal water plane stays on a fixed sea level when the graded road moves',()=>{
  const scene=new THREE.Scene(),visual=createWorldTourScene(scene);
  const root=scene.getObjectByName('World Tour authored scenery');
  const water=root.children.find(child=>child.isMesh&&child.geometry.type==='PlaneGeometry');
  assert.ok(water,'authored coastal sea mesh');
  try {
    for(const quality of ['low','medium','high']){
      for(const distance of [0,600,1300,2400,4700]){
        visual.update('coastal',distance,quality,RACE_TRACKS.coastal.sections,2,true);
        scene.updateMatrixWorld(true);
        assert.equal(water.visible,true);
        // The camera-rebased scene follows the vehicle; a fixed world sea
        // must change camera-relative height by the *negative* road climb.
        const relativeY=water.getWorldPosition(new THREE.Vector3()).y;
        const roadAltitude=trackPoint('coastal',distance).y;
        assert.ok(Math.abs(relativeY+roadAltitude+33)<.002,
          `coastal/${quality}@${distance}: sea moves with road (relativeY=${relativeY})`);
      }
    }
    visual.update('tokyo',900,'high',RACE_TRACKS.tokyo.sections,2,true);
    assert.equal(water.visible,false,'Tokyo must not inherit Coast water');
  } finally {visual.dispose();}
});

test('Medium World Tour detail has its own roadside prop budget',()=>{
  const anchor=({distance,side,offset,size,slot})=>[distance,side,offset,size,slot].join('|');
  const byAnchor=items=>new Map(items.map(item=>[anchor(item),item]));
  for(const id of ids)for(const chunk of [3,8,13]){
    const high=detailPlan(id,chunk,'high',false,false);
    const medium=detailPlan(id,chunk,'medium',false,false);
    const low=detailPlan(id,chunk,'low',false,false);
    const keys=items=>new Set(items.map(item=>item.distance+'|'+item.side+'|'+item.kind));
    const full=keys(high),mid=keys(medium),small=keys(low);
    assert.ok(low.length<medium.length&&medium.length<high.length,
      id+' chunk '+chunk+' must stream low < medium < high roadside models');
    assert.ok([...small].every(k=>mid.has(k)),id+' low-detail obstacles must remain in Medium');
    assert.ok([...mid].every(k=>full.has(k)),id+' Medium must be a subset of the full authored scenery');
    assert.ok(medium.every(item=>item.slot<3||low.some(i=>i.distance===item.distance&&i.side===item.side)),
      id+' never removes any collision-important prop kept by Low');
    const obstacles=items=>items.flatMap(item=>solidParts(id,item));
    for(const quality of ['low','medium','high']){
      assert.deepEqual(obstacles(detailPlan(id,chunk,quality,false,true)),obstacles(high),
        id+' finite scenery preserves collision bounds on '+quality);
    }
    // Finite World Tour visuals (the default): Medium keeps every Low anchor and the High look of its props.
    const finite=detailPlan(id,chunk),finiteMedium=detailPlan(id,chunk,'medium'),finiteLow=detailPlan(id,chunk,'low');
    const finiteFull=byAnchor(finite),finiteMid=byAnchor(finiteMedium);
    assert.ok(finiteLow.length<finiteMedium.length&&finiteMedium.length<finite.length,
      id+' chunk '+chunk+' must stream finite low < medium < high roadside models');
    for(const item of finiteLow){
      const replacement=finiteMid.get(anchor(item));
      assert.ok(replacement,id+' keeps the Low world anchor in Medium');
      if(item.kind!==replacement.kind)
        assert.ok(!solidParts(id,item).length&&!solidParts(id,replacement).length,
          id+' only substitutes visual geometry at shared Low and Medium anchors');
    }
    for(const item of finiteMedium)
      assert.equal(finiteFull.get(anchor(item))?.kind,item.kind,id+' Medium props keep their High appearance and anchor');
  }
});

test('every World Tour chunk keeps the same collision boxes across quality tiers',()=>{
  const boxes=(id,chunk,quality)=>detailPlan(id,chunk,quality)
    .flatMap(item=>solidParts(id,item)).map(box=>JSON.stringify(box)).sort();
  for(const id of ids)for(let chunk=0;chunk*SCENERY_CHUNK_METRES<=RACE_TRACKS[id].length;chunk++){
    const low=boxes(id,chunk,'low');
    assert.deepEqual(boxes(id,chunk,'medium'),low,id+' Medium collision boxes in chunk '+chunk);
    assert.deepEqual(boxes(id,chunk,'high'),low,id+' High collision boxes in chunk '+chunk);
  }
});
