import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, Raycaster, Scene, Vector3 } from 'three';
import { trackFrame } from '../src/track-paths.ts';
import { createFrostbiteRaceScene } from '../src/frostbite-race-scene.ts';
import { createStormlineRaceScene } from '../src/stormline-megacity-race-scene.ts';
import { createVolcanicCrownRaceScene } from '../src/volcanic-crown-race-scene.ts';
import { createMonsoonRuinsRaceScene } from '../src/monsoon-ruins-race-scene.ts';

const cases = {
  'frostbite-canyon':[createFrostbiteRaceScene,/^race-road$/],
  'stormline-megacity':[createStormlineRaceScene,/^stormline:road:/],
  'volcanic-crown':[createVolcanicCrownRaceScene,/^physical-road$/,/^(left|right)-terrain$/],
  'monsoon-ruins':[createMonsoonRuinsRaceScene,/^monsoon-course-mud-road$/,/^monsoon-jungle-river-valley-terrain$/],
};

for(const [id,[factory,road,ground]] of Object.entries(cases))test(id+' uses its own road and ground behind the actual start',()=>{
  const scene=new Scene(),race=factory(scene);
  const f=trackFrame(id,0);
  try {
    for(const tier of ['low','high']) {
      race.update(0,...(id==='frostbite-canyon'?[tier,0,false]:[0,false,tier]));
      scene.updateMatrixWorld(true);
      const roads=[],terrain=[];
      race.group.traverseVisible(o=>{if(o instanceof Mesh&&road.test(o.name))roads.push(o);if(ground?.test(o.name))terrain.push(o);});
      const forward=new Vector3(...f.forward),right=new Vector3(...f.right);
      const hit=(s,x,targets,far)=>{
        const p=new Vector3(0,25,0).addScaledVector(forward,s).addScaledVector(right,x);
        return new Raycaster(p,new Vector3(0,-1,0),0,far).intersectObjects(targets,false).length>0;
      };
      for(const s of [-80,-44,-12,-.25,.25])for(const x of [-9,0,9])assert.ok(hit(s,x,roads,31),tier+' road '+s+' '+x);
      if(ground)for(const s of [-80,-44,-12,-.25,.25])for(const x of [-29,29])assert.ok(hit(s,x,terrain,58),tier+' bank '+s+' '+x);
    }
  }finally{race.dispose();}
});
