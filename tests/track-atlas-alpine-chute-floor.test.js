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

test('the four other Alpine dips reveal their lower banks without dropping the floor between them',()=>{
  const scene=new Scene(), box=new BoxGeometry();
  const b=createClassicBackdrop(scene,box,()=>{});
  const y=(distance,quality='high')=>{
    b.updateSky('alpine','track',false,quality,7,distance);
    return b.sea.position.y;
  };
  try{
    for(const [station,below] of [[6060,-8.2],[7310,-14.2],[7980,-11.3],[8670,-17.3]]){
      assert.ok(y(station)<below,`the original terrain at ${station} m should draw in front of the fallback`);
      assert.equal(y(station,'low'),-6);
    }
    for(const station of [5900,6320,7020,7730,8360,9000]) assert.equal(y(station),-6);
    assert.equal(y(6630),-19); // original tested chute stays unchanged
  }finally{
    b.disposeInactiveMountainGeometry();
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose?.();});
    box.dispose();
  }
});
