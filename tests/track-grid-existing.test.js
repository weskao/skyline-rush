import test from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,InstancedMesh,Matrix4,Mesh,MeshBasicMaterial,Raycaster,Scene,Vector3} from 'three';
import {createClassicRoadRender} from '../src/classic-road-render.ts';
import {classicRoadRoute} from '../src/classic-road-routes.ts';
import {createCircuitScene} from '../src/circuit-scene.ts';
import {circuitFrame,CIRCUIT_LENGTH} from '../src/circuit-track.ts';
import {roadRibbon} from '../src/geometry.ts';
import {RACE_TRACKS} from '../src/race-tracks.ts';

test('all four classic roads already carry their own pavement past the grid in both rear lanes',()=>{
  const scene=new Scene(), art=new MeshBasicMaterial();
  const count=120, road=new Mesh(roadRibbon(count),art), geo=new BoxGeometry();
  const names=['laneLines','curbs','edgeLines','railLights','tunnelRoofs','tunnelWalls','shortcutDeck','surfaceMarks'];
  const meshes={road,...Object.fromEntries(names.map(name=>[name,new InstancedMesh(geo,art,count*3)]))};
  scene.add(...Object.values(meshes));
  const render=createClassicRoadRender(meshes,count,(mesh,i,x,y,z)=>mesh.setMatrixAt(i,new Matrix4().makeTranslation(x,y,z)));
  try{
    for(const id of ['coast','neon','canyon','aurora']){
      const route=classicRoadRoute(id);
      render.update(id,route,0,RACE_TRACKS[id].sections,false,true);
      scene.updateMatrixWorld(true);
      for(const s of [-48,-24,-12,-.25,.25]) for(const lane of [-9,0,9]){
        const [x,z]=route.point(s,lane);
        const ray=new Raycaster(new Vector3(x,5,z),new Vector3(0,-1,0),0,10);
        assert.ok(ray.intersectObject(road,false).length,id+' road '+s+' '+lane);
      }
    }
  }finally{geo.dispose();road.geometry.dispose();art.dispose();}
});

test('Harbor uses the existing wrapped race track at the starting line, never a straight lead-in',()=>{
  const scene=new Scene(),view=createCircuitScene(scene);
  try{
    view.update(0,'high');
    scene.updateMatrixWorld(true);
    const road=scene.getObjectByName('Harbor Circuit').children[0];
    for(const s of [-48,-24,-12,-.25,.25])for(const lane of [-9,0,9]){
      const f=circuitFrame(s), wrapped=circuitFrame(s+CIRCUIT_LENGTH);
      assert.deepEqual(f.point,wrapped.point);
      const x=f.point.x+f.right[0]*lane,z=f.point.z+f.right[2]*lane;
      assert.ok(new Raycaster(new Vector3(x,5,z),new Vector3(0,-1,0),0,10).intersectObject(road,false).length,'Harbor seam '+s+' '+lane);
    }
  }finally{view.dispose();}
});
