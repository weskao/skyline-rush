import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {Scene,Vector3} from 'three';
import {createCircuitScene} from '../../src/circuit-scene.ts';
import {circuitFrame,CIRCUIT_RADIUS,CIRCUIT_HALF_WIDTH} from '../../src/circuit-track.ts';
import {harborBoatPath} from '../../src/harbor-workboat.ts';

const world=new Scene(), layer=createCircuitScene(world), root=world.getObjectByName('Harbor Circuit');
assert.equal(root.children.length,0,'the race scene must retain lazy setup');
const start=circuitFrame(0).point;
assert.deepEqual([start.x,start.y,Math.abs(start.z)],[0,0,0]);
layer.update(0,'high',32,false);
world.updateMatrixWorld(true);
const [road,amber,pale,inner,outer,land,water,rocks,beacon,boat,berths]=root.children;
assert.equal(root.children.length,11);
assert.equal(beacon.name,'Harbor beacon');
assert.equal(boat.name,'Harbor seaward utility workboat');
assert.equal(berths.name,'Harbor service berth silhouettes');
assert.equal(outer.geometry,inner.geometry);
assert.ok(Math.abs(outer.scale.x-(CIRCUIT_RADIUS+CIRCUIT_HALF_WIDTH)/CIRCUIT_RADIUS)<1e-8);
assert.ok(Math.abs(inner.scale.x-(CIRCUIT_RADIUS-CIRCUIT_HALF_WIDTH)/CIRCUIT_RADIUS)<1e-8);
const vector=new Vector3();
function surface(mesh,first=0,count=mesh.geometry.attributes.position.count) {
 const {geometry:g}=mesh, attrs=g.attributes;
 const index=Array.from(g.index?.array??Array.from({length:attrs.position.count},(_,i)=>i));
 const triangles=[];
 for(let i=0;i<index.length;i+=3){
  const t=index.slice(i,i+3);
  const hits=t.filter(j=>j>=first&&j<first+count).length;
  assert.ok(hits===0||hits===3,'part crosses a geometry owner');
  if(hits)triangles.push(t.map(j=>j-first));
 }
 function attribute(a,width){
  return Array.from({length:count},(_,j)=>Array.from({length:width},(_,k)=>a.array[(j+first)*a.itemSize+k]));
 }
 return {
  positions:Array.from({length:count},(_,j)=>{
    vector.fromBufferAttribute(attrs.position,j+first).applyMatrix4(mesh.matrixWorld);
    return [vector.x,-vector.z,vector.y];
  }),
  triangles,
  ...(attrs.uv?{uvs:attribute(attrs.uv,2)}:{}),
  ...(attrs.color?{colors:attribute(attrs.color,3)}:{}),
  material:{linear:mesh.material.color.toArray(),roughness:mesh.material.roughness??null,
    vertexColors:mesh.material.vertexColors===true,unlit:mesh.material.isMeshBasicMaterial===true}
 };
}
const parts=Object.fromEntries([
 ['Race Road Ribbon',road],['Amber Edge Stripes',amber],['Pale Lane Stripes',pale],
 ['Outer Guardrail',outer],['Inner Guardrail',inner],['Shoreline Land',land],
 ['Harbor Sea',water],['Rocky Waterfront',rocks],['Lighthouse Column',beacon.children[0]],
 ['Lighthouse Lantern Crown',beacon.children[1]],['Harbor seaward utility workboat',boat]
].map(([name,mesh])=>[name,surface(mesh)]));
for(const [i,{name,anchor,first,count}] of berths.userData.wharfParts.entries()){
 const part='Berth '+(anchor<1300?'A':'B')+' | '+name+' | '+String(i+1).padStart(2,'0');
 parts[part]=surface(berths,first,count);
}
assert.equal(Object.keys(parts).length,48);
const path=harborBoatPath(),scratch={};
const closedBoatPath=Array.from({length:1024},(_,i)=>{
 const {x,z}=path.write(path.period*i/1024,scratch);
 return [x,-z,boat.position.y];
});
const conversion='Three.js (x,y,z) to Blender (x,-z,y), meters. Absolute trace at route 0 and simulation input clock 32 s.';
await writeFile(process.argv[2],JSON.stringify({conversion,parts,closedBoatPath})+'\n');
layer.dispose();
