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

test('the earlier Alpine dips reveal their lower banks without dropping the floor between them',()=>{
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
    for(const station of [5900,6320,7020,7730,8360,8420]) assert.equal(y(station),-6);
    assert.equal(y(6630),-19); // original tested chute stays unchanged
  }finally{
    b.disposeInactiveMountainGeometry();
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose?.();});
    box.dispose();
  }
});

test('the descent fallback does not cover the existing deep Alpine valley floor or finish banks',()=>{
  const scene=new Scene(), box=new BoxGeometry(), b=createClassicBackdrop(scene,box,()=>{});
  const y=(m,q='high',id='alpine',endless=false,preset='track')=>{
    b.updateSky(id,preset,endless,q,7,m);
    return b.sea.position.y;
  };
  try{
    for(const [m,lowestVisible] of [[8560,-72.3],[8670,-87.1],[9000,-33.8],[9945,-13.9]]){
      assert.ok(y(m)<lowestVisible,`the real bank at ${m} m must not be hidden by the plane`);
      assert.equal(y(m,'medium'),y(m));
      assert.equal(y(m,'low'),-6);
      assert.equal(y(m,'high','alpine',true),-6);
      assert.equal(y(m,'high','alpine',false,'clear'),-6);
      assert.equal(y(m,'high','coastal'),-6);
    }
    assert.ok(y(8450)>y(8560),'blend in rather than abruptly clearing the backdrop');
    assert.ok(y(10080)>y(10000),'bring the plane back gradually after the finish');
    assert.equal(y(10180),-9,'the finite finish-bank apron clears the last painted bank');
    assert.equal(y(10180,'medium'),-9);
    assert.ok(y(10180)<y(10200)&&y(10200)<y(10220)&&y(10220)<-6,'the local apron fades without a step');
    assert.equal(y(10240),-6);
    assert.equal(y(10241),-6);
    assert.equal(y(10180,'low'),-6);
    assert.equal(y(10180,'high','alpine',true),-6);
    assert.equal(y(10180,'high','alpine',false,'clear'),-6);
    assert.equal(y(10180,'high','coastal'),-6);
  }finally{
    b.disposeInactiveMountainGeometry();
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose?.();});
    box.dispose();
  }
});
