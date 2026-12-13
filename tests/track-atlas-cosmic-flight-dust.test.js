import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Scene } from 'three';
import { createClassicBackdrop } from '../src/classic-backdrop.ts';
import * as orbit from '../src/courses/cosmic-sky.ts';

test('Cosmic orbital dust is finite, softly bounded, and used by the existing sky draw only',()=>{
  assert.equal(typeof orbit.cosmicFlightDustMix,'function','give the flight zone its own sky weight');
  const mix=orbit.cosmicFlightDustMix;
  for(const [id,preset,endless,tier,metres] of [
    ['cosmic','track',false,'high',3410],['cosmic','track',false,'high',5000],
    ['cosmic','track',false,'low',4120],['cosmic','night',false,'high',4120],
    ['cosmic','track',true,'high',4120],['alpine','track',false,'high',4120],
    ['cosmic','track',false,'high',NaN],
  ])assert.equal(mix(id,preset,endless,tier,metres),0);
  assert.equal(mix('cosmic','track',false,'medium',4120),1);
  for(const station of [3460,4960]){
    const amount=mix('cosmic','track',false,'high',station);
    assert.ok(amount>0&&amount<1,'taper the edges rather than popping the sky');
  }
  const scene=new Scene(), box=new BoxGeometry(), backdrop=createClassicBackdrop(scene,box,()=>{});
  try{
    const siblings=scene.children.length, sky=backdrop.sky;
    backdrop.updateSky('cosmic','track',false,'high',0,4120);
    assert.equal(sky.material.uniforms.cosmicFlightDust.value,1);
    assert.match(sky.material.fragmentShader,/cosmicDustSky\(dir,col,cosmicFlightDust,time,cloud\)/,'reuse the existing sky grain instead of sampling new noise');
    assert.match(sky.material.fragmentShader,/cosmicPlanetSky\(dir,col\)/);
    assert.equal(sky.material.depthWrite,false,'retain the background draw rather than overlaying the track');
    backdrop.updateSky('cosmic','track',false,'low',5,4120);
    assert.equal(sky.material.uniforms.cosmicFlightDust.value,0);
    backdrop.updateSky('coastal','track',false,'high',5,4120);
    assert.equal(sky.material.uniforms.cosmicFlightDust.value,0);
    assert.equal(scene.children.length,siblings);
  }finally{
    scene.traverse(o=>{if(o.geometry!==box)o.geometry?.dispose();o.material?.dispose();});
    box.dispose();
  }
});
