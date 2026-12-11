import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, InstancedMesh, Matrix4, MeshStandardMaterial } from 'three';
import { RACE_TRACKS, SHORTCUT_TOLERANCE, shortcutPylons } from '../src/game.js';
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
