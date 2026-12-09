import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createDuneTempestVisualChunk } from '../src/courses/dune-tempest-chunk.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';
import { sampleRoute,routeLength } from '../src/course-route-frame.ts';

const sample=(id,s)=>sampleRoute(graph,id,s),length=id=>routeLength(graph,id);
const scene=new THREE.Scene();
const build=(id,start,end,tier='medium')=>createDuneTempestVisualChunk(scene,id,start,end,length,sample,tier);
const road=chunk=>chunk.group.getObjectByName('Dune road');
const shader=()=>({uniforms:{},vertexShader:'#include <uv_vertex>',
  fragmentShader:'#include <color_fragment>\n#include <roughnessmap_fragment>'});

test('Dune weathered pavement has a continuous phase and still draws one drivable mesh',()=>{
  const end='finish-sprint',a=build(end,0,127),b=build(end,127,268),untouched=build('sunset-start',0,127);
  try{
    const pa=road(a),pb=road(b),sand=road(untouched);
    assert.ok(pa.isMesh && pa.material.color.getHex()!==sand.material.color.getHex());
    const ua=pa.geometry.getAttribute('uv'),ub=pb.geometry.getAttribute('uv');
    for(let k=0;k<4;k++){
      assert.equal(ua.getX(ua.count-4+k),ub.getX(k));
      assert.equal(ua.getY(ua.count-4+k),ub.getY(k));
    }
    const on=shader(), off=shader();
    pa.material.onBeforeCompile(on);
    assert.ok(on.uniforms.atlasRoadPaintStrength.value>0);
    assert.match(on.fragmentShader,/atlasPaintedDash/);
    assert.equal(sand.geometry.getAttribute('uv'),undefined);
    const geometry=pa.geometry;
    a.update(0,'low',false);
    pa.material.onBeforeCompile(off);
    assert.doesNotMatch(off.fragmentShader,/atlasPaintedDash/);
    assert.equal(pa.geometry,geometry);
    a.update(1,'high',false);
    const back=shader();pa.material.onBeforeCompile(back);
    assert.match(back.fragmentShader,/atlasPaintedDash/);
    assert.equal(a.group.children.filter(x=>x.name==='Dune road').length,1);
  }finally{a.dispose();b.dispose();untouched.dispose();}
});
