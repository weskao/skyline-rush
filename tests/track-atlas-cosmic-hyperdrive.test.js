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

test('Cosmic conduit ends step down toward the open deck outside both mouths',()=>{
  const kit=createSceneryKit(),tunnels=createTunnelKit(kit);
  try {
    for(const [chunk,s] of [[42,5042],[45,5518]]){
      const root=tunnels.buildChunk('cosmic',chunk,RACE_TRACKS.cosmic.sections);
      assert.equal(root.children.length,1);
      const mesh=root.children[0],p=mesh.geometry.getAttribute('position'),frame=trackFrame('cosmic',s,true);
      const center=new Vector3(frame.point.x,frame.point.y,frame.point.z);
      const right=new Vector3(...frame.right),up=new Vector3(...frame.up),v=new Vector3();
      for(const side of [-1,1]){
        const end=center.clone().addScaledVector(right,side*18.8).addScaledVector(up,1.85);
        assert.ok(Array.from({length:p.count},(_,i)=>i).some(i=>v.fromBufferAttribute(p,i).distanceToSquared(end)<.00001),'each conduit ends on the outer open deck');
      }
      const ray=new Raycaster(center,up,.01,15.4);
      for(const lane of [-11.5,0,11.5]){
        ray.ray.origin.set(frame.point.x,frame.point.y,frame.point.z).addScaledVector(right,lane);
        assert.deepEqual(ray.intersectObject(mesh),[]);
      }
      assert.ok(mesh.geometry.index.count<6500);
    }
  }finally{tunnels.dispose();kit.dispose();}
});

test('the spectral channel has a continuous violet guide above both deck edges, separate from the panel lamps',()=>{
  const kit=createSceneryKit(), tunnels=createTunnelKit(kit);
  try {
    const [entry,middle,exit]=[42,44,45].map(chunk=>
      tunnels.buildChunk('cosmic',chunk,RACE_TRACKS.cosmic.sections).children[0]);
    const next=tunnels.buildChunk('cosmic',43,RACE_TRACKS.cosmic.sections).children[0];
    const cutGuide=[];
    for(const [mesh,s] of [[entry,5060],[entry,5068],[entry,5160],[next,5160],[middle,5364],[exit,5500]]){
      const frame=trackFrame('cosmic',s,true),center=new Vector3(frame.point.x,frame.point.y,frame.point.z);
      const right=new Vector3(...frame.right),up=new Vector3(...frame.up);
      const {position,color}=mesh.geometry.attributes,p=new Vector3();
      const tonesAt=(side,height)=>{
        const target=center.clone().addScaledVector(right,side*14.45).addScaledVector(up,height);
        return Array.from({length:position.count},(_,i)=>i)
          .filter(i=>p.fromBufferAttribute(position,i).distanceToSquared(target)<.00001)
          .map(i=>[color.getX(i),color.getY(i),color.getZ(i)]);
      };
      for(const side of [-1,1]){
        const line=tonesAt(side,1.12), base=tonesAt(side,.24);
        const guide=line.filter(([r,g,b])=>b>.68&&r<.20&&r>g);
        assert.ok(guide.length>0,`violet guide at ${s} on side ${side}`);
        if(s===5160)cutGuide.push(guide);
        assert.ok(base.length>=1&&base.every(([, ,b])=>b<.38),'leave the lower metal base and roadway dark');
      }
    }
    assert.deepEqual(cutGuide.slice(0,2),cutGuide.slice(2),'color is identical across the chunk cut');
    const shader={...ShaderLib.standard,uniforms:{}};
    entry.material.onBeforeCompile(shader,undefined);
    assert.match(shader.fragmentShader,/totalEmissiveRadiance \+= cosmicGuide/);
    assert.match(shader.fragmentShader,/totalEmissiveRadiance \+= cosmicLamp/);
    const color=entry.geometry.getAttribute('color');
    assert.equal(color.itemSize,3,'reuse the baked RGB attribute, not another vertex stream');
    assert.equal(entry.material,exit.material);
  }finally{tunnels.dispose();kit.dispose();}
});

test('paired lavender ceiling lenses have the wider transverse silhouette of the reference',()=>{
  const kit=createSceneryKit(), tunnels=createTunnelKit(kit);
  try {
    const interval=RACE_TRACKS.cosmic.sections.find(section=>section.type==='boost-tunnel');
    const {geometry}=tunnels.buildChunk('cosmic',42,RACE_TRACKS.cosmic.sections).children[0];
    const anchor=trackFrame('cosmic',interval.from+12,true);
    const origin=new Vector3(anchor.point.x,anchor.point.y,anchor.point.z);
    const across=new Vector3(...anchor.right), up=new Vector3(...anchor.up),forward=new Vector3(...anchor.forward);
    const pos=geometry.getAttribute('position'),rgb=geometry.getAttribute('color'),v=new Vector3();
    const lens=[[],[]];
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).sub(origin);
      const x=v.dot(across), y=v.dot(up), z=v.dot(forward);
      if(y>21 && y<21.5 && Math.abs(z)<1 && rgb.getX(i)>.53 && rgb.getZ(i)>.9) lens[x<0?0:1].push([x,z]);
    }
    const bounds=lens.map(points=>{
      assert.equal(points.length,24,'preserve the existing opaque box topology for each lens');
      const xs=points.map(point=>point[0]), zs=points.map(point=>point[1]);
      return {width:Math.max(...xs)-Math.min(...xs),depth:Math.max(...zs)-Math.min(...zs)};
    });
    assert.ok(bounds.every(({width,depth})=>width>=3.2 && width<=3.5 && depth>=1.2 && depth<=1.5),'two broad light strips, not short dots');
  }finally{tunnels.dispose();kit.dispose();}
});
