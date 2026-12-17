import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {Box3,Raycaster,Scene,Vector3} from 'three';
import {createModelCache} from '../src/asset-model-loader.ts';
import {atlasPlans} from '../src/track-atlas-placement.ts';
import {createTrackAtlasScene} from '../src/track-atlas-scene.ts';
import {sampleSkyfallRoad} from '../src/courses/skyfall-archipelago.ts';
import {createSkyfallWorld} from '../src/courses/skyfall-world.ts';
import {raceCameraView,rigBack,rigFov,rigHeight} from '../src/race-camera.ts';

for(const [quality,portrait] of [['high',false],['medium',true]])test(`Skyfall ${quality} terrace landmark stays seated and clears the elevated road at the approach`,async()=>{
  const id='skyfall-archipelago',s=2224,f=sampleSkyfallRoad('approach',s);
  const scene=new Scene(),world=createSkyfallWorld(scene,quality);
  const cache=createModelCache({baseUrl:'/',retainReleasedModels:()=>true,fetch:async u=>new Response(await readFile('public'+u))});
  const layer=createTrackAtlasScene(scene,{baseUrl:'/',loadCache:async()=>cache});
  try{
    world.setFocus([{edgeId:'approach',localS:s}]);
    world.group.position.set(-f.point.x,-f.point.y,-f.point.z);
    const update=()=>layer.update(id,s,quality,f.point,true,true);
    update();
    for(let i=0;i<180&&!layer.root.visible;i++){await new Promise(r=>setTimeout(r,4));update();}
    const stage=layer.root.children.find(o=>o.visible);
    assert.equal(stage?.name,'Atlas station 1');
    scene.updateMatrixWorld(true);
    const anchor=atlasPlans(id)[1][0],terrain=[],road=[];
    world.group.traverse(o=>{
      if(o.name==='Skyfall playable island terraces')terrain.push(o);
      if(o.name.endsWith(' banked playable road'))road.push(o);
    });
    const islandHit=new Raycaster(new Vector3(anchor.x-f.point.x,anchor.y-f.point.y+30,anchor.z-f.point.z),new Vector3(0,-1,0),0,120).intersectObjects(terrain).find(hit=>hit.point.y+f.point.y<=anchor.y+12);
    assert.ok(islandHit,'real terrain anchors this precise site');
    const box=new Box3().setFromObject(stage),camera=raceCameraView(0,portrait),speed=25;
    const eye=new Vector3(...f.forward).multiplyScalar(-rigBack(camera,rigFov(camera,speed)));
    eye.y+=rigHeight(camera,0);
    assert.ok(box.min.y<islandHit.point.y-2,'the same fused support still penetrates real terrain, including on Medium');
    assert.ok(stage.position.y<=anchor.y-f.point.y-.849,'do not float the platform above the road grade');
    const top=new Vector3(...stage.position).setY(box.max.y-.3),dir=top.clone().sub(eye),length=dir.length();
    assert.equal(new Raycaster(eye,dir.normalize(),.01,length-.01).intersectObjects(road).length,0,'the upper landmark is no longer behind the real road mesh');
    let meshes=0;stage.traverse(o=>{if(o.isMesh)meshes++;});
    assert.equal(meshes,1,'uses the existing fused opaque draw');
  }finally{layer.dispose();world.dispose();}
});
