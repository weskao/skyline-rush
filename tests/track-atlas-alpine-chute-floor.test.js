import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Scene } from 'three';
import { createClassicBackdrop } from '../src/classic-backdrop.ts';
import { cosmicRunoutHorizonY } from '../src/courses/cosmic-sky.ts';

test('the finite Alpine chute drops the existing fallback below the lower bank, without lowering other views',()=>{
  const scene=new Scene(), box=new BoxGeometry();
  const b=createClassicBackdrop(scene,box,()=>{});
  const y=(id,dist,quality='high',endless=false,preset='track')=>{
    b.updateSky(id,preset,endless,quality,7,dist);return b.sea.position.y;
  };
  try{
    const mesh=b.sea, geometry=mesh.geometry, material=mesh.material;
    assert.equal(y('alpine',6401),-6);
    assert.ok(y('alpine',6630)<-15,'the old -6m floor hides the real bank at about -14m');
    assert.equal(y('alpine',6780,'medium'),y('alpine',6780));
    assert.ok(y('alpine',6530)>y('alpine',6630),'smooth entry into the lowered floor');
    assert.ok(y('alpine',6900)>y('alpine',6630),'smooth return to the original floor');
    assert.equal(y('alpine',6970),-6);
    assert.equal(y('alpine',6630,'low'),-6);
    assert.equal(y('alpine',6630,'high',true),-6);
    assert.equal(y('alpine',6630,'high',false,'clear'),-6);
    assert.equal(y('cosmic',10020),cosmicRunoutHorizonY('cosmic',false,10020));
    assert.equal(y('coastal',6630),-6);
    assert.equal(b.sea,mesh);assert.equal(mesh.geometry,geometry);assert.equal(mesh.material,material);
  }finally{
   b.disposeInactiveMountainGeometry();
   scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose?.();});
   box.dispose();
  }
});
