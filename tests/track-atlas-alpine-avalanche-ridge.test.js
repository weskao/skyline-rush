import test from 'node:test';
import assert from 'node:assert/strict';
import { DoubleSide, Group, Matrix4, Raycaster, Scene, ShaderLib, Vector3 } from 'three';
import { createWorldTourScene } from '../src/world-tour-scene.js';
import { RACE_TRACKS } from '../src/game.js';
import { trackFrame } from '../src/track-paths.ts';
import { WORLD_THEMES } from '../src/world-tour-themes.js';
import { makeWorldTourHero, placeWorldTourLandmarks } from '../src/world-tour-landmark-placement.js';

test('the finite Alpine avalanche landmark trades the smooth cones for one vertex-coloured crest batch',()=>{
  const scene=new Scene(),tour=createWorldTourScene(scene);
  const show=(q,endless=false)=>{
    tour.update('alpine',6060,q,RACE_TRACKS.alpine.sections,7,true,endless);
    return tour.landmarks().find(h=>h.userData.entry.kind==='mountain');
  };
  const geometry=(hero)=>hero.children.filter(o=>o.isMesh);
  try{
    const basic=show('low'), old=geometry(basic);
    assert.equal(basic.name,'World Tour landmark: mountain');
    assert.equal(old.length,2);
    const pose=[basic.position.toArray(),basic.quaternion.toArray(),basic.scale.toArray()];
    const priorTriangles=old.reduce((t,m)=>t+m.geometry.index.count/3,0);
    const high=show('high'), [ridge]=geometry(high);
    assert.equal(high.name,'World Tour landmark: alpine-avalanche-ridge','the rectilinear approach must use the authored crest');
    assert.deepEqual([high.position.toArray(),high.quaternion.toArray(),high.scale.toArray()],pose);
    assert.equal(high.userData.entry,basic.userData.entry);
    assert.equal(geometry(high).length,1);assert.ok(ridge.material.vertexColors);
    const {geometry:g}=ridge;
    assert.equal(g.attributes.position.count,g.attributes.color.count);
    assert.ok(g.index.count/3<=priorTriangles);
    g.computeBoundingBox();
    assert.ok(g.boundingBox.min.x>=-112 && g.boundingBox.max.x<=114 && g.boundingBox.max.y<=126);
    const tint=new Set();
    for(let i=0,a=g.attributes.color;i<a.count;i++)tint.add([a.getX(i),a.getY(i),a.getZ(i)].join(','));
    assert.ok(tint.size>=8,'exposed rock, snow fields and cool gullies share the same draw');
    assert.equal(show('medium'),high,'switching between detailed tiers reuses the GPU mesh');
    let disposed=0;g.addEventListener('dispose',()=>disposed++);
    assert.equal(show('low').name,basic.name);
    assert.equal(disposed,1);
    assert.equal(show('high',true).name,basic.name);
  }finally{tour.dispose();}
});


test('the non-colliding ridge never overhangs a mainline lane or the runout',()=>{
  const track='alpine', theme=WORLD_THEMES[track], root=new Group();
  const hero=makeWorldTourHero(track,theme.landmarks.find(p=>p.kind==='mountain'),true,theme);
  root.add(hero);
  const basis=new Matrix4();
  placeWorldTourLandmarks(root,track,(mesh,id,s,x,y)=>{
    const f=trackFrame(id,s,true);
    const right=new Vector3(...f.right), up=new Vector3(...f.up);
    mesh.position.copy(f.point).addScaledVector(right,x).addScaledVector(up,y);
    mesh.quaternion.setFromRotationMatrix(basis.makeBasis(right,up,new Vector3(...f.forward).negate()));
  },0,true);
  const mesh=hero.children[0], ray=new Raycaster(), down=new Vector3(0,-1,0);
  mesh.material.side=DoubleSide;root.updateMatrixWorld(true);
  try{
    for(let s=0;s<=10200;s+=20){
      const {point,right}=trackFrame(track,s,true);
      for(const lane of [-12,-6,0,6,12]){
        ray.set(new Vector3(point.x+lane*right[0],point.y+350,point.z+lane*right[2]),down);
        assert.equal(ray.intersectObject(mesh,false).length,0,`ridge crosses road at ${s} m, lateral ${lane}`);
      }
    }
  }finally{mesh.geometry.dispose();mesh.material.dispose();}
});


test('near screenshot rock faces show antialiased seams without new textures, lights or meshes',()=>{
  const track='alpine',theme=WORLD_THEMES[track];
  const ridge=makeWorldTourHero(track,theme.landmarks.find(p=>p.kind==='mountain'),true,theme);
  const [mesh]=ridge.children, shader={...ShaderLib.standard,uniforms:{}};
  try{
    mesh.material.onBeforeCompile(shader);
    assert.match(shader.vertexShader,/vAvalancheRock\s*=\s*position/);
    assert.match(shader.fragmentShader,/fwidth\(bedding\)/);
    assert.match(shader.fragmentShader,/diffuseColor\.rgb \*= 1\. - rockSeam/);
    assert.equal(ridge.children.length,1);
    assert.equal(mesh.material.map,null);
    assert.ok(mesh.material.depthWrite&&!mesh.material.transparent);
  }finally{mesh.geometry.dispose();mesh.material.dispose();}
});
