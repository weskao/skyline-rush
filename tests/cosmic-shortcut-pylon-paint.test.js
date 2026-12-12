import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, InstancedMesh, Matrix4, MeshStandardMaterial } from 'three';
import * as pylons from '../src/shortcut-pylon-render.ts';

test('Cosmic flight pylons use a static purple marker finish only on finite medium and high',()=>{
  assert.equal(typeof pylons.installCosmicShortcutPylonPaint,'function');
  const material=new MeshStandardMaterial({ color: '#d9dcda' });
  const geometry=new BoxGeometry();
  const mesh=new InstancedMesh(geometry,material,8);
  const sections=[{type:'shortcut',from:3000,to:3500,x:-6,altitude:4}];
  try {
    const updatePaint=pylons.installCosmicShortcutPylonPaint(material);
    const shader={
      uniforms:{},
      vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>',
    };
    material.onBeforeCompile(shader,undefined);
    const enabled=shader.uniforms.cosmicShortcutMarkerPaint;
    assert.match(shader.vertexShader,/position\.y/);
    assert.match(shader.fragmentShader,/totalEmissiveRadiance/);
    assert.doesNotMatch(shader.fragmentShader,/time|sin\(/);
    assert.equal(material.transparent,false);
    const matrix=new Matrix4(), baseline=[];
    pylons.updateFallbackShortcutPylons(mesh,'cosmic',false,sections,3000,(_at,x,y)=>[x,y,-50]);
    mesh.getMatrixAt(0,matrix);baseline.push(...matrix.elements);
    for(const [track,endless,tier,value] of [
      ['cosmic',false,'high',1],['cosmic',false,'medium',1],['cosmic',false,'low',0],
      ['cosmic',true,'high',0],['canyon',false,'high',0],
    ]){
      updatePaint(track,endless,tier);
      assert.equal(enabled.value,value);
      mesh.getMatrixAt(0,matrix);
      assert.deepEqual(matrix.elements,baseline,'paint does not relocate a colliding warning');
    }
  } finally { mesh.dispose(); geometry.dispose(); material.dispose(); }
});
