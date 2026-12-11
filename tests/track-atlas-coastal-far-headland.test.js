import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,BoxGeometry} from 'three';
import {createClassicBackdrop} from '../src/classic-backdrop.ts';
import {putInstance} from '../src/geometry.ts';

test('the late sheltered bay lowers its existing distant silhouette, not other routes or quality levels',()=>{
  const scene=new Scene(), box=new BoxGeometry();
  const {mountains,updateSky}=createClassicBackdrop(scene,box,putInstance);
  const original=mountains.geometry, count=mountains.count;
  const source={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
  mountains.material.onBeforeCompile(source,null);
  const mix=source.uniforms.coastalHeadlandMix;
  try{
    updateSky('coastal','track',false,'high',2,8800);
    assert.equal(mix?.value,1,'late Coastal Horizon activates the distant headland profile');
    updateSky('coastal','track',false,'high',2,7050);
    assert.ok(mix.value>.4&&mix.value<.7,'profile eases into the bay');
    for(const [track,preset,endless,quality,d] of [
      ['coastal','track',false,'low',8800], ['coastal','track',true,'high',8800],
      ['coastal','fog',false,'high',8800], ['coast','track',false,'high',8800],
      ['coastal','track',false,'high',6556],
    ]){
      updateSky(track,preset,endless,quality,2,d);assert.equal(mix.value,0);
    }
    assert.equal(mountains.geometry,original);
    assert.equal(mountains.count,count);
  }finally{
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  }
});
