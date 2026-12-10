import test from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3,ShaderLib,Scene} from 'three';
import {createSceneryKit} from '../src/world-tour-scenery.js';
import {createWorldTourScene} from '../src/world-tour-scene.js';
import {createTunnelKit} from '../src/world-tour-tunnels.js';
import {trackFrame} from '../src/track-paths.ts';
import {RACE_TRACKS} from '../src/game.js';

test('the Cosmic hyperdrive enclosure follows the curve, joins between streamed chunks and clears flight lanes',()=>{
  const kit=createSceneryKit(), tunnels=createTunnelKit(kit);
  try{
    const nodes=[42,43,44,45].flatMap(index=>tunnels.buildChunk('cosmic',index,RACE_TRACKS.cosmic.sections).children);
    assert.equal(nodes.length,4);
    assert.ok(nodes.every(o=>o.name==='Cosmic curved hyperdrive shell'&&o.isMesh&&o.userData.ownGeometry));
    assert.ok(nodes.every(o=>o.material===nodes[0].material && !o.material.transparent));
    let colored=0;
    for(const o of nodes){
      const geo=o.geometry;
      assert.ok(geo.index.count<6500);
      colored+=geo.attributes.color.count;
    }
    assert.ok(colored>1000);
    const points=g=>{
      const p=g.attributes.position;
      return new Set(Array.from({length:p.count},(_,i)=>[p.getX(i),p.getY(i),p.getZ(i)].join(',')));
    };
    for(const [i,left] of nodes.slice(0,-1).entries()){
      const right=points(nodes[i+1].geometry);
      assert.ok([...points(left.geometry)].filter(x=>right.has(x)).length>=12,'opening matches the next chunk');
    }
    const ray=new Raycaster(new Vector3(),new Vector3(),.01,15.4), clear=new Vector3();
    for(let s=5062;s<5498;s+=6){
      const f=trackFrame('cosmic',s,true), side=new Vector3(...f.right),up=new Vector3(...f.up);
      for(const lane of [-11.5,0,11.5]){
        clear.set(f.point.x,f.point.y,f.point.z).addScaledVector(side,lane);
        ray.ray.set(clear,up);
        assert.equal(ray.intersectObjects(nodes,false).length,0,`blocking ${s} at lane ${lane}`);
      }
    }
    const shader={...ShaderLib.standard,uniforms:{}};
    nodes[0].material.onBeforeCompile(shader,undefined);
    assert.match(shader.fragmentShader,/cosmicLamp/);
  } finally {tunnels.dispose();kit.dispose();}
});

test('the authored Cosmic channel does not keep a redundant translucent ceiling pass',()=>{
  const scene=new Scene(), tour=createWorldTourScene(scene);
  try{
    tour.update('cosmic',5210,'high',RACE_TRACKS.cosmic.sections);
    const group=scene.getObjectByName('Playable speed tunnel');
    const proxy=group.children.filter(node=>node.isInstancedMesh);
    assert.ok(group.visible&&proxy.length===2);
    assert.ok(proxy.every(panel=>!panel.visible));
    const tokyo=RACE_TRACKS.tokyo.sections.find(s=>s.type==='boost-tunnel');
    tour.update('tokyo',(tokyo.from+tokyo.to)/2,'high',RACE_TRACKS.tokyo.sections);
    assert.ok(proxy.every(panel=>panel.visible));
  }finally {tour.dispose();}
});
