import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry,Scene } from 'three';
import { createClassicBackdrop } from '../src/classic-backdrop.ts';

test('finite Cosmic reveals the original lower hyperdrive shell without changing the shared draw or finish',()=>{
  const scene=new Scene(),box=new BoxGeometry(),backdrop=createClassicBackdrop(scene,box,()=>{});
  const mesh=backdrop.sea,geometry=mesh.geometry,material=mesh.material;
  const y=(m,q='high',mode=false,preset='track',id='cosmic')=>{
    backdrop.updateSky(id,preset,mode,q,7,m);
    return mesh.position.y;
  };
  try{
    const controls=[[4800,-12.4],[4900,-16.7],[5030,-13.8],[5060,-14.5],[5180,-7.6]];
    for(const [m,below] of controls)assert.ok(y(m)<below,`the nearest tunnel shell at ${m} m should draw before the fallback`);
    assert.equal(y(5030,'medium'),y(5030));
    for(const m of [4200,4600,5380,6500,9700])assert.equal(y(m),-6);
    assert.ok(y(4680)>y(4800));
    assert.ok(y(5300)>y(5180));
    assert.equal(y(10080),-36);
    assert.equal(y(10080,'low'),-36);
    assert.equal(y(5030,'low'),-6);
    assert.equal(y(5030,'high',true),-6);
    assert.equal(y(5030,'high',false,'clear'),-6);
    assert.equal(y(5030,'high',false,'track','coastal'),-6);
    assert.equal(backdrop.sea,mesh);assert.equal(mesh.geometry,geometry);assert.equal(mesh.material,material);
  }finally{
    backdrop.disposeInactiveMountainGeometry();
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose?.();});
    box.dispose();
  }
});
