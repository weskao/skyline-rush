import assert from 'node:assert/strict';
import test from 'node:test';
import {Scene, BoxGeometry} from 'three';
import {atlasCloudStructure,createClassicBackdrop} from '../src/classic-backdrop.ts';

test('The finite alpine default uses its own clear daylight dome without opening another scene layer',()=>{
  const scene=new Scene(), box=new BoxGeometry(), backdrop=createClassicBackdrop(scene,box,()=>{});
  try {
    const children=scene.children.slice(), dome=backdrop.sky.geometry, material=backdrop.sky.material;
    const uniform=material.uniforms.cloudStructure;
    for(const tier of ['medium','high']){
      assert.equal(atlasCloudStructure('alpine','track',false,tier),7);
      backdrop.updateSky('alpine','track',false,tier,0,8510);
      assert.equal(uniform.value,7);
      assert.equal(backdrop.sky.geometry,dome);
      assert.equal(backdrop.sky.material,material);
      assert.equal(backdrop.sun.visible,false);
      assert.deepEqual(scene.children,children);
    }
    for(const [id,preset,endless,tier,value] of [
      ['alpine','track',false,'low',0],['alpine','track',true,'high',0],
      ['alpine','rain',false,'high',0],['alpine','night',false,'high',0],
      ['monsoon-ruins','track',false,'high',6],['stormline-megacity','track',false,'high',5],
      ['coastal','track',false,'high',0],
    ]){
      backdrop.updateSky(id,preset,endless,tier,0,8510);
      assert.equal(uniform.value,value);
    }
  }finally{
    backdrop.disposeInactiveMountainGeometry();
    for(const node of scene.children){if(node.geometry!==box)node.geometry.dispose(); node.material.dispose();}
    box.dispose();
  }
});
