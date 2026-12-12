import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Scene,Vector3} from 'three';
import {COASTAL_SEA_LEVEL} from '../src/coastal-waterline.ts';
import {createSceneryKit} from '../src/world-tour-scenery.js';
import {createWorldTourMotion} from '../src/world-tour-motion.js';
import {createWorldTourScene} from '../src/world-tour-scene.js';

const nearWater=y=>y<=COASTAL_SEA_LEVEL&&y>=COASTAL_SEA_LEVEL-.5;
test('finite coastal ships sit level at the actual ocean surface, not at road altitude',()=>{
  const kit=createSceneryKit(),ship=kit.build('coastal','ship',1.15),ordinary=kit.build('coastal','ship',1.15);
  for(const m of [830,1460,3410,5060,8920]){
    kit.place(ship,'coastal',m,120,0,true);kit.place(ordinary,'coastal',m,120,0,false);
    assert.ok(nearWater(ship.position.y),`static vessel is sitting in the sea at ${m}`);
    assert.ok(Math.abs(ship.rotation.x)<1e-6 && Math.abs(ship.rotation.z)<1e-6);
    assert.ok(!nearWater(ordinary.position.y),'Endless uses its unchanged older placement');
    assert.equal(ship.position.x,ordinary.position.x);assert.equal(ship.position.z,ordinary.position.z);
  }
});

test('the moving coastal ship stays on the sea across interpolation and resets its transform on mode changes',()=>{
  const scene=new Group(),scenery=new Group(),kit=createSceneryKit();
  const motion=createWorldTourMotion(kit,scene,scenery);
  try{
    for(const [m,seconds] of [[3410,0],[3413,.2],[3449,4],[7680,78]]){
      motion.update('coastal',m,'high',seconds,false);
      const ship=scene.getObjectByName('motion:ship');
      assert.ok(ship?.visible&&nearWater(ship.position.y),`motion hull from frame ${m}`);
      assert.ok(Math.abs(ship.rotation.x)<1e-6&&Math.abs(ship.rotation.z)<1e-6);
    }
    const ship=scene.getObjectByName('motion:ship');
    motion.update('coastal',3410,'high',0,false,true);
    assert.ok(!nearWater(ship.position.y),'Endless does not get coastal authored fixes');
    motion.update('coastal',3410,'medium',0,true,false);
    assert.ok(nearWater(ship.position.y),'leaving Endless at the same stream step re-seats the ship');
    motion.update('coastal',3410,'low',0,false,false);
    assert.equal(ship.visible,false,'Low still has no background ship');
  }finally{motion.dispose();}
});

test('the runtime vessel stays at the rendered waterline across world rebases and freezes with reduced motion',()=>{
  const scene=new Scene(),tour=createWorldTourScene(scene),v=new Vector3();
  const ocean=()=>{
    let water;
    scene.traverse(o=>{if(o.material?.customProgramCacheKey().startsWith('coastal-tour-water')) water=o;});
    assert.ok(water?.visible);
    return water.getWorldPosition(v).y;
  };
  const shipPosition=()=>{
    const ship=scene.getObjectByName('motion:ship');
    assert.ok(ship?.visible);
    const p=ship.getWorldPosition(new Vector3());
    assert.ok(Math.abs(p.y-ocean()+.18)<1e-8,'render root and visible ocean translate together');
    return p;
  };
  try{
    for(const m of [1450,3410,5810,8920]){
      tour.update('coastal',m,'high',[],0);
      const initial=shipPosition();
      tour.update('coastal',m,'high',[],28);
      assert.ok(shipPosition().distanceTo(initial)>20,'normal motion advances the existing offshore hull');
      tour.update('coastal',m,'high',[],28,true);
      assert.ok(shipPosition().distanceTo(initial)<1e-8,'reduced motion freezes at the original marine pose');
    }
  }finally{tour.dispose();}
});
