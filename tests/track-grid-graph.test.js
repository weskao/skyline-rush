import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, Raycaster, Scene, Vector3 } from 'three';
import { createCourseRaceScene } from '../src/course-race-scene.ts';
import { DUNE_TEMPEST_RACE } from '../src/courses/dune-tempest-race.ts';
import { SKYFALL_ARCHIPELAGO_RACE } from '../src/courses/skyfall-archipelago-race.ts';
import { sampleRoute } from '../src/course-route-frame.ts';
import { RACE_DRIVER_IDS } from '../src/race-grid.ts';

for(const [trackId,spec,reach,name] of [
  ['dune-tempest',DUNE_TEMPEST_RACE,30,/^Dune road$/],
  ['skyfall-archipelago',SKYFALL_ARCHIPELAGO_RACE,60,/^Skyfall .*playable road$/],
])test(trackId+' continues playable-width visuals behind the graph start',()=>{
  const scene=new Scene(),view=createCourseRaceScene(scene);
  const edgeId=spec.graph.groundRoute[0],f=sampleRoute(spec.graph,edgeId,0);
  const cars=new Map(RACE_DRIVER_IDS.map(id=>[id,{travel:{currentEdgeId:edgeId,localS:0}}]));
  try{
    for(const tier of ['low','high']){
      view.update({trackId,elapsed:0,course:{spec,cars}},tier);
      const root=scene.getObjectByName('CourseGraph race scenery');
      root.updateMatrixWorld(true);
      const roads=[];
      root.traverseVisible(o=>{if(o instanceof Mesh&&name.test(o.name))roads.push(o);});
      for(const s of [-reach,-12,-.25,.25])for(const x of [-9,0,9]){
        const p=new Vector3(0,5,0).addScaledVector(new Vector3(...f.forward),s).addScaledVector(new Vector3(...f.right),x);
        assert.ok(new Raycaster(p,new Vector3(0,-1,0),0,10).intersectObjects(roads,false).length,tier+' road '+s+' '+x);
      }
    }
  }finally{view.dispose();}
});
