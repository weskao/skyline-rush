import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, BoxGeometry } from 'three';
import { atlasCloudStructure, createClassicBackdrop } from '../src/classic-backdrop.ts';
import { createWorldTourScene } from '../src/world-tour-scene.js';
import { RACE_TRACKS } from '../src/game.js';

test('Cosmic reference planet has one opaque sky pass, no new geometry, and does not override other modes', () => {
  for (const quality of ['medium','high']) assert.equal(atlasCloudStructure('cosmic','track',false,quality),4);
  for (const [preset,endless,quality] of [['sunset',false,'high'],['track',true,'high'],['track',false,'low']]) {
    assert.equal(atlasCloudStructure('cosmic',preset,endless,quality),0);
  }
  for (const [id,expected] of [['frostbite-canyon',3],['canyon',2],['skyfall-archipelago',1],['aurora',0]]) {
    assert.equal(atlasCloudStructure(id,'track',false,'high'),expected);
  }
  const scene=new Scene(), box=new BoxGeometry();
  const {sky,updateSky}=createClassicBackdrop(scene,box,()=>{});
  try {
    const shape=sky.geometry;
    assert.equal(scene.children.length,5);
    assert.equal(sky.material.depthWrite,false);
    assert.equal(sky.material.transparent,false);
    assert.match(sky.material.fragmentShader,/if \(cosmicPlanet\) col = cosmicPlanetSky\(dir,col\);/);
    assert.match(sky.material.fragmentShader,/planetFrontRing/);
    updateSky('cosmic','track',false,'high',0,15);
    assert.equal(sky.material.uniforms.cloudStructure.value,4);
    assert.equal(sky.geometry,shape);
    updateSky('frostbite-canyon','track',false,'high',0,15);
    assert.equal(sky.material.uniforms.cloudStructure.value,3);
  } finally {
    for (const obj of scene.children) {
      if (obj.geometry!==box) obj.geometry.dispose();
      obj.material.dispose();
    }
    box.dispose();
  }
});

test('the reference sky planet replaces both solid placeholders, not the flight gate', () => {
  const scene=new Scene(), box=new BoxGeometry();
  const backdrop=createClassicBackdrop(scene,box,()=>{}), tour=createWorldTourScene(scene);
  const render=(metres,quality='high',preset='track',endless=false)=>{
    const hasReferencePlanet=backdrop.updateSky('cosmic',preset,endless,quality,0,metres);
    tour.update('cosmic',metres,quality,RACE_TRACKS.cosmic.sections,0,false,endless,0,true,hasReferencePlanet);
  };
  const circles=()=>tour.landmarks().filter(node=>node.userData.entry.kind==='planet');
  try {
    render(1213);
    assert.equal(circles().length,2,'retain the fallback meshes across quality switches');
    assert.ok(circles().every(planet=>!planet.visible),'no duplicate planet in front of the reference sky');
    render(6600);
    assert.ok(circles().every(planet=>!planet.visible),'both landmark positions use the same single planet');
    render(4090);
    assert.ok(tour.landmarks().find(node=>node.userData.entry.kind==='cosmic-gate').visible);
    for(const [quality,preset,endless] of [['low','track',false],['high','sunset',false],['high','track',true]]) {
      render(1213,quality,preset,endless);
      assert.equal(circles().filter(planet=>planet.visible).length,1,'restore the nearby fallback outside reference-sky mode');
    }
  } finally {
    tour.dispose();
    for(const obj of scene.children){if(obj.geometry!==box)obj.geometry.dispose();obj.material.dispose();}
    box.dispose();
  }
});
