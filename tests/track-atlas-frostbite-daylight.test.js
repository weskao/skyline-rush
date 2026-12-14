import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene, BoxGeometry } from 'three';
import { atlasCloudStructure, createClassicBackdrop } from '../src/classic-backdrop.ts';

test('Frostbite reference daylight stays in the existing sky dome and leaves Aurora and overrides alone', () => {
  for (const quality of ['medium', 'high']) {
    assert.equal(atlasCloudStructure('frostbite-canyon', 'track', false, quality), 3);
  }
  for (const [id,preset,endless,quality,expected] of [
    ['frostbite-canyon','track',false,'low',0], ['frostbite-canyon','track',true,'high',0],
    ['frostbite-canyon','night',false,'high',0], ['frostbite-canyon','rain',false,'medium',0],
    ['aurora','track',false,'high',0], ['skyfall-archipelago','track',false,'high',1],
    ['canyon','track',false,'high',2], ['dune-tempest','track',false,'high',0],
  ]) assert.equal(atlasCloudStructure(id,preset,endless,quality), expected);
  const scene = new Scene(), box = new BoxGeometry();
  const {sky,sun,updateSky} = createClassicBackdrop(scene,box,()=>{});
  try {
    const gpu = sky.material.uniforms.cloudStructure;
    updateSky('frostbite-canyon','track',false,'high',4,3800);
    assert.equal(gpu.value,3);
    assert.equal(sun.visible,false);
    assert.equal(scene.children.length,5);
    assert.match(sky.material.fragmentShader,/polarDaylight/);
    assert.match(sky.material.fragmentShader,/if\s*\(!polarDaylight\s*&&\s*aurora\s*>\s*0\.0\)/);
    updateSky('frostbite-canyon','night',false,'high',4,3800);
    assert.equal(gpu.value,0);
    assert.equal(sky.material.uniforms.cloudStructure,gpu);
  } finally {
    for (const obj of scene.children) {
      if (obj.geometry !== box) obj.geometry.dispose();
      obj.material.dispose();
    }
    box.dispose();
  }
});

test('the finite polar sky keeps its pale horizon and bright snow cloud tips while deepening the blue above them',()=>{
  const scene=new Scene(), box=new BoxGeometry(), back=createClassicBackdrop(scene,box,()=>{});
  try{
    const shader=back.sky.material.fragmentShader;
    const polar=shader.match(/else if \(polarDaylight\) \{\s*skyTop=vec3\(([^)]+)\);\s*skyHorizon=vec3\(([^)]+)\);/);
    assert.ok(polar,'use the existing scoped polar daylight sky');
    const [r,g,b]=polar[1].split(',').map(Number);
    assert.ok(r>=.19&&r<=.25 && g-r>=.14 && b-g>=.17,'clearly blue rather than slate gray overhead');
    assert.deepEqual(polar[2].split(',').map(Number),[.59,.69,.77],'keep existing horizon fog transition');
    assert.match(shader,/vec3 iceCloud=mix\(vec3\([^)]*\),vec3\(\.83,\.86,\.88\),smoothstep/);
  }finally{
    for(const obj of scene.children){
      if(obj.geometry!==box)obj.geometry.dispose();
      obj.material.dispose();
    }
    box.dispose();
  }
});
