import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { BoxGeometry, InstancedMesh, Matrix4, MeshStandardMaterial } from 'three';
import { RACE_TRACKS, SHORTCUT_TOLERANCE, shortcutPylons } from '../src/game.js';
import { trackLocalPosition } from '../src/track-paths.ts';
import { classicRoadPosition } from '../src/classic-road-position.ts';
import { legacyClassicRoad } from '../src/classic-road-routes.ts';
import { updateFallbackShortcutPylons } from '../src/shortcut-pylon-render.ts';

test('a passed Coastal marker clears grounded chase without hiding the approach warning',()=>{
  const geometry=new BoxGeometry(),material=new MeshStandardMaterial();
  const mesh=new InstancedMesh(geometry,material,8);
  const position=(s,x,y,origin)=>[x,y,origin-s];
  const sections=RACE_TRACKS.coastal.sections;
  const source=sections.filter(s=>s.type==='shortcut').flatMap(shortcutPylons);
  const last=source.at(-1), index=source.length-1, matrix=new Matrix4();
  try{
    const ground={quality:'high',altitude:0,preview:false};
    const slot=(track='coastal',endless=false,distance=4709,view=ground)=>{
      updateFallbackShortcutPylons(mesh,track,endless,sections,distance,position,view);
      mesh.getMatrixAt(index,matrix);
      return matrix.elements.slice(12,15);
    };
    assert.deepEqual(slot(),[0,-1000,0]);
    assert.deepEqual(slot('coastal',false,4697),[Math.fround(last.x),last.altitude,-3]);
    assert.deepEqual(slot('coastal',false,4702),[Math.fround(last.x),last.altitude,2]);
    assert.deepEqual(slot('coastal',false,4709,{...ground,altitude:6}),[Math.fround(last.x),last.altitude,9]);
    assert.deepEqual(slot('coastal',false,4709,{...ground,quality:'low'}),[Math.fround(last.x),last.altitude,9]);
    assert.deepEqual(slot('coastal',false,4709,{...ground,preview:true}),[Math.fround(last.x),last.altitude,9]);
    assert.deepEqual(slot('coastal',true),[Math.fround(last.x),last.altitude,9]);
    assert.deepEqual(slot('cosmic'),[Math.fround(last.x),last.altitude,9]);
    assert.ok(Math.abs(matrix.elements[5]-SHORTCUT_TOLERANCE*2)<.0001);
    assert.deepEqual(sections.filter(s=>s.type==='shortcut').flatMap(shortcutPylons),source);
  }finally{mesh.dispose();geometry.dispose();material.dispose();}
});

// Until 2026-12-23 these five maps drew the posts on the default road: seen from 50 m away, up to 98 m from the solid ones.
test('every map draws the corridor posts on the road frame its physics uses',()=>{
  for(const id of ['taipei','tokyo','alpine','coastal','cosmic']){
    const off=RACE_TRACKS[id].sections.filter(s=>s.type==='shortcut').flatMap(shortcutPylons).map(post=>{
      const origin=post.distance-50,solid=trackLocalPosition(id,post.distance,post.x,post.altitude,origin);
      const flat=classicRoadPosition(legacyClassicRoad,post.distance,post.x,post.altitude,origin);
      return Math.hypot(...flat.map((v,i)=>v-solid[i]));
    });
    assert.ok(Math.max(...off)>10,`${id}: the default road is not this map's road`);
  }
  const world=readFileSync(new URL('../src/world.js',import.meta.url),'utf8');
  assert.match(world,/const at = \(d, x, y\) => trackId === 'spiral' \? skyPosition\(d, x, y, distance\)[^\n]*\n\s*: framedRoad\(trackId, endlessActive\) \? trackLocalPosition\(trackId, d, x, y, distance\)/);
  assert.match(world,/updateFallbackShortcutPylons\(shortcutPylonMeshes, trackId, endlessActive, race\.sections, distance, at,/);
});
