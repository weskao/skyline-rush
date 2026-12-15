import assert from 'node:assert/strict';
import test from 'node:test';
import {BoxGeometry, Color, FogExp2, Group, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Scene, Vector3} from 'three';
import {WebGLAttributes} from 'three/src/renderers/webgl/WebGLAttributes.js';
import {createSpiralLook} from '../src/spiral-look.ts';
import {SPIRAL_NODES} from '../src/spiral-scenery-plan.ts';
import {SKY_LIFE_NODES} from '../src/spiral-sky-life.ts';
import {createSkyScene} from '../src/sky-scene.js';
import {createSpiralEdgeModules} from '../src/spiral-edge-modules.ts';
const getAccent=w=>w.parts.group.children.find(o=>o.isInstancedMesh&&o.material===w.parts.trim.accent);
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
const eq=(a,b)=>assert.ok(bytes(a).equals(bytes(b)));
function paired(){
 const a=createSkyScene(new Scene()),b=createSkyScene(new Scene()),target=getAccent(b);
 const adorn=createSpiralEdgeModules(target);
 const state=(distance,tier,endless,enabled=true)=>{
   adorn.setEnabled(enabled&&tier!=='low');
   a.update(distance,tier,endless);b.update(distance,tier,endless);
   adorn.stream(distance,endless);
 };
 function pair(){
  const t=getAccent(a).instanceMatrix.array,n=target.instanceMatrix.array;
  let changed=0;
  for(let i=0;i<t.length;i++)if(!Object.is(t[i],n[i])){
   assert.ok([8,9,10].includes(i%16));changed++;
  }
  const visit=(p,q)=>{
   assert.equal(p.children.length,q.children.length);assert.equal(p.type,q.type);
   assert.deepEqual(p.position.toArray(),q.position.toArray());
   if(p.geometry){
    assert.equal(Object.keys(p.geometry.attributes).length,Object.keys(q.geometry.attributes).length);
    for(const [k,v] of Object.entries(p.geometry.attributes))eq(v.array,q.geometry.attributes[k].array);
    if(p.geometry.index)eq(p.geometry.index.array,q.geometry.index.array);
   }
   if(p.isInstancedMesh){assert.equal(p.count,q.count);if(q!==target)eq(p.instanceMatrix.array,q.instanceMatrix.array);}
   p.children.forEach((c,i)=>visit(c,q.children[i]));
  };
  visit(a.parts.group,b.parts.group);
  return changed;
 }
 return {a,b,target,adorn,state,pair,close:()=>{adorn.setEnabled(false);a.dispose();b.dispose();}};
}
test('single daylight helix uses only existing accent Z axes, restores exact stock on phase/tier/endless/detach, and avoids stationary matrix uploads',()=>{
 const k=paired();
 try{
  k.state(2550,'high',false);assert.ok(k.pair()>0);
  const originalRef=k.target.instanceMatrix.array,geo=k.target.geometry,mat=k.target.material;
  assert.equal(k.adorn.retainedBytes,140*2*3*4);
  const ver=k.target.instanceMatrix.version;k.state(2558,'high',false);assert.equal(k.target.instanceMatrix.version,ver);
  k.state(2560,'high',false);assert.ok(k.pair()>0);
  k.state(2560,'high',false,false);assert.equal(k.pair(),0);
  k.state(2560,'medium',false);assert.ok(k.pair()>0);k.adorn.setEnabled(false);assert.equal(k.pair(),0);
  k.state(2560,'high',true);assert.equal(k.pair(),0);
  k.state(2575,'high',false);assert.ok(k.pair()>0);k.state(2575,'low',false);assert.equal(k.pair(),0);
  for(const d of [1650,3370,4860,5748,6558,7000]){k.state(d,'high',false);assert.equal(k.pair(),0);}
  assert.equal(k.target.geometry,geo);assert.equal(k.target.material,mat);assert.equal(k.target.instanceMatrix.array,originalRef);
 }finally{k.close();}
});
test('ordinary archived 2.551 km chase has on-screen gaps in both cyan edges but stock joints meet',()=>{
 const k=paired();
 try{
  const d=2550.826666666703;k.state(d,'high',false);
  const eye=new PerspectiveCamera(67.12,16/9,.1,3000);
  eye.matrixWorld.fromArray([-0.997724528537334,1.5178830414797062e-17,-0.06742228974867621,0,0.0030373036593880904,0.9989847805164581,-0.044946446833588685,0,0.06735384132649834,-0.0450489544438486,-0.9967116191567553,0,0.02124366184426274,1.9928276541124208,-6.637173150487698,1]);
  eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
  k.a.parts.group.updateMatrixWorld(true); k.b.parts.group.updateMatrixWorld(true);
  const start=Math.floor((d-140)/10)*10,m=new Matrix4();
  function mark(mesh,row,side,z){mesh.getMatrixAt(2*(row-start)/10+side,m);
   const p=new Vector3(0,0,z).applyMatrix4(m).applyMatrix4(mesh.matrixWorld).project(eye);
   return [(p.x+1)*320,(1-p.y)*180,p.z];
  }
  for(const side of [0,1]){
   let count=0;
   for(let row=2570;row<=2650;row+=10){
    const p=mark(k.target,row,side,-.5),q=mark(k.target,row+10,side,.5);
    if([p,q].some(([x,y,z])=>x<0||x>640||y<0||y>360||z<0||z>=1))continue;
    const x=mark(getAccent(k.a),row,side,-.5),y=mark(getAccent(k.a),row+10,side,.5);
    const gap=Math.hypot(p[0]-q[0],p[1]-q[1]),stock=Math.hypot(x[0]-y[0],x[1]-y[1]);
    if(gap>=1.5&&gap>2*stock)count++;
   }
   assert.ok(count>=2,'readable projected discontinuities on side '+side+': '+count);
  }
 }finally{k.close();}
});

test('real look attaches the accent stage only during a mounted finite clear day and restores on night or detach',()=>{
 const stage=new Scene(),sky=createSkyScene(stage),home=new Group(),box=new BoxGeometry(),surface=new MeshStandardMaterial(),
  dome=new Mesh(box,new MeshBasicMaterial()),source=new Group(),control=createSkyScene(new Scene());
 stage.background=new Color('#94b7c9');stage.fog=new FogExp2('#a3bdc8',.001);
 home.add(dome);
 for(const name of [...SPIRAL_NODES,'tower','tower_far',...SKY_LIFE_NODES]){
  const node=new Mesh(box,surface);node.name=name;source.add(node);
 }
 const look=createSpiralLook({parts:sky.parts,dome,home,scene:stage,clock:{value:0}});
 const compare=(preset,quality,endless,mounted=true)=>{
   look.update('spiral',preset,quality,mounted);
   sky.update(2550,quality,endless);control.update(2550,quality,endless);
   const a=getAccent(sky).instanceMatrix.array,b=getAccent(control).instanceMatrix.array;
   return bytes(a).equals(bytes(b));
 };
 try{
  assert.equal(compare('track','high',false),true,'procedural fallback not modified');
  look.attachKit(source);
  assert.equal(compare('track','high',false),false);
  assert.equal(compare('night','high',false),true);
  assert.equal(compare('day','medium',false),false);
  assert.equal(compare('day','low',false),true);
  assert.equal(compare('day','high',true),true);
  assert.equal(compare('track','high',false),false);
  look.detachKit();
  eq(getAccent(sky).instanceMatrix.array,getAccent(control).instanceMatrix.array);
 }finally{look.dispose();sky.dispose();control.dispose();box.dispose();surface.dispose();dome.material.dispose();}
});
test('steady helix sector uploads fold into the stock single buffer-subdata transfer',()=>{
 const k=paired();
 function mirror(){
   let bound;const calls=[];
   const attributes=WebGLAttributes({
    FLOAT:5126,createBuffer:()=>({}),bindBuffer:(_,b)=>{bound=b;},
    bufferData:(_,a)=>{bound.array=a.slice();calls.push(['create',a.byteLength]);},
    bufferSubData:(_,byteOff,a,start,count)=>{
     const data=start===undefined?a:a.subarray(start,start+count);
     bound.array.set(data,byteOff/a.BYTES_PER_ELEMENT);calls.push(['upload',data.byteLength]);
    },
   });
   return {attributes,calls};
 }
 const a=mirror(),b=mirror();
 const sync=()=>{
  const sa=getAccent(k.a).instanceMatrix,sb=k.target.instanceMatrix;
  a.attributes.update(sa,0);b.attributes.update(sb,0);
  eq(b.attributes.get(sb).buffer.array,sb.array);
 };
 try{
  for(const d of [2520,2522,2530,2531,2540,2549,2550,2558,2560,2580]){k.state(d,'high',false);sync();}
  assert.deepEqual(a.calls,b.calls);
  assert.equal(b.calls.filter(c=>c[0]==='upload').length,5);
  assert.equal(b.calls.at(-1)[1], (180 + 15) * 2 * 16 * Float32Array.BYTES_PER_ELEMENT,
    'one upload covers both the 180 racing rows and 15 reserved approach rows');
  k.state(2580,'high',false,false);sync();
  assert.equal(a.calls.length+1,b.calls.length,'same-sector campaign exit needs one exact restore upload');
  assert.equal(k.pair(),0);
 }finally{k.close();}
});

test('second finite daylight accent span starts after the flight return without growing the stream cache',()=>{
 const k=paired();
 try{
  const stockGeometry=k.target.geometry,stockMaterial=k.target.material;
  k.state(2550,'high',false);const helix=Buffer.from(bytes(k.target.instanceMatrix.array));
  for(const d of [7720,7728,7779,7780]){k.state(d,'high',false);assert.equal(k.pair(),0);}
  for(const d of [7930,8150,8500]){k.state(d,'high',false);assert.ok(k.pair()>0);}
  const version=k.target.instanceMatrix.version;
  k.state(8503,'high',false);assert.equal(k.target.instanceMatrix.version,version);
  k.state(8503,'low',false);assert.equal(k.pair(),0);
  k.state(8503,'medium',false);assert.ok(k.pair()>0);
  k.state(8503,'medium',false,false);assert.equal(k.pair(),0);
  k.state(8503,'high',true);assert.equal(k.pair(),0);
  for(const d of [8960,8990,9920]){k.state(d,'high',false);assert.equal(k.pair(),0);}
  k.state(2550,'high',false);assert.deepEqual(bytes(k.target.instanceMatrix.array),helix);
  assert.equal(k.adorn.retainedBytes,3360);
  assert.equal(k.target.geometry,stockGeometry);assert.equal(k.target.material,stockMaterial);
 }finally{k.close();}
});
