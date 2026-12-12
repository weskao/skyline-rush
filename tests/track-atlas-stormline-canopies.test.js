import assert from 'node:assert/strict';
import test from 'node:test';
import {Matrix4,Scene,Vector3} from 'three';
import {createStormlineChunk} from '../src/courses/stormline-scenery.ts';
import {sampleStormlineRoad} from '../src/courses/stormline-course-graph.ts';
import {PLAYABLE_COURSE_GRAPH,stormlineRuntimeLength} from '../src/courses/stormline-megacity-runtime-adapter.ts';
import {createStormlineRaceScene} from '../src/stormline-megacity-race-scene.ts';

test('midcity rain shelters share the opaque facade draw and anchor off the road, independent of split',()=>{
  const id='downcity-s',build=(from,to,q)=>createStormlineChunk(id,from,to,sampleStormlineRoad,q);
  const [full,a,b,low]=[build(0,660,'high'),build(0,300,'high'),build(300,660,'high'),build(0,660,'low')];
  const name='stormline:buildings:'+id, m=new Matrix4();
  const read=chunk=>{
    const mesh=chunk.group.getObjectByName(name);
    const {canopyFirstInstance,canopyStations}=mesh.userData;
    return {mesh,canopyStations,poses:Array.from({length:mesh.count-canopyFirstInstance},(_,i)=>{
      mesh.getMatrixAt(canopyFirstInstance+i,m);return m.toArray();
    })};
  };
  try{
    const x=read(full),left=read(a),right=read(b);
    assert.ok(x.mesh.isInstancedMesh && x.poses.length>12);
    assert.equal(full.group.children.filter(o=>o.name===name).length,1);
    assert.ok(!x.mesh.material.transparent&&x.mesh.material.depthWrite);
    assert.deepEqual(x.poses,[...left.poses,...right.poses]);
    assert.deepEqual(x.canopyStations,[130,490]);
    assert.equal(low.group.getObjectByName(name).userData.canopyFirstInstance,undefined);
    const color=x.mesh.geometry.getAttribute('atlasStormFacade');
    const reference=x.canopyStations.map(s=>sampleStormlineRoad(id,s));
    let grounded=0;
    for(const [i,p] of x.poses.entries()){
      const f=reference[Math.floor(i/(x.poses.length/2))];
      const c=new Vector3(...f.point), r=new Vector3(...f.right);
      m.fromArray(p);
      for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5]){
        const at=new Vector3(x,y,z).applyMatrix4(m);
        assert.ok(Math.abs(at.clone().sub(c).dot(r))>17,'all closed canopy components stay outside the road');
        assert.ok(at.y>=-.31&&at.y<=5.2);
        if(Math.abs(at.y+.25)<.12)grounded++;
      }
      assert.equal(color.getX(x.mesh.userData.canopyFirstInstance+i),0,'solid metal does not borrow the tower window shader');
    }
    assert.ok(grounded>=16);
  }finally{[full,a,b,low].forEach(c=>c.dispose());}
});

test('live Stormline Low hides the shelter if the city batch has already been warmed',()=>{
  const scene=new Scene(), city=createStormlineRaceScene(scene);
  try{
    city.update(7800,0,false,'high');
    const found=[];
    city.group.traverse(o=>{if(o.userData.canopyFirstInstance!==undefined)found.push(o);});
    assert.equal(found.length,8);
    const graph=PLAYABLE_COURSE_GRAPH;
    const allRoad=graph.groundRoute.flatMap(id=>Array.from({length:Math.ceil(stormlineRuntimeLength(id)/8)},
      (_,i)=>sampleStormlineRoad(id,i*8).point));
    const matrix=new Matrix4(), p=new Vector3();
    for(const mesh of found)for(let i=mesh.userData.canopyFirstInstance;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5]){
        p.set(x,y,z).applyMatrix4(matrix);
        for(const at of allRoad)
          assert.ok((p.x-at[0])**2+(p.z-at[2])**2>18.8**2,'no overlap with another curving road');
      }
    }
    const originals=found.map(o=>o.count);
    city.update(7800,1,false,'low');
    found.forEach(o=>assert.equal(o.count,o.userData.canopyFirstInstance));
    city.update(7800,2,false,'high');
    assert.deepEqual(found.map(o=>o.count),originals);
  }finally{city.dispose();}
});


test('each existing rain shelter marks only its roof underside for an opaque warm soffit finish',()=>{
  const edge='downcity-s',name='stormline:buildings:'+edge;
  const cases=[createStormlineChunk(edge,0,660,sampleStormlineRoad,'high'),
    createStormlineChunk(edge,129,131,sampleStormlineRoad,'medium'),
    createStormlineChunk(edge,0,660,sampleStormlineRoad,'low')];
  try{
    for(const chunk of cases.slice(0,2)){
      const mesh=chunk.group.getObjectByName(name), meta=mesh.geometry.getAttribute('atlasStormFacade');
      const first=mesh.userData.canopyFirstInstance;
      assert.ok(meta,'a shelter-only stream slice still needs the same facade batch shader');
      for(let i=first;i<mesh.count;i++){
        assert.equal(meta.getX(i),0,'no window grid on a shelter');
        assert.equal(meta.getZ(i),(i-first)%11===0?-1:0,'only a pre-existing slab, never a column or edge, carries the soffit tint');
      }
      const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
        fragmentShader:'#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>'};
      mesh.material.onBeforeCompile(shader);
      assert.match(shader.vertexShader,/normal\.y < -\.5/);
      assert.match(shader.fragmentShader,/atlasCanopySoffitInsert/);
      assert.match(shader.fragmentShader,/atlasStormFacadeEnabled > 0\.5/);
      assert.ok(mesh.material.depthWrite&&!mesh.material.transparent);
    }
    assert.equal(cases[2].group.getObjectByName(name).geometry.getAttribute('atlasStormFacade'),undefined);
  }finally{cases.forEach(c=>c.dispose());}
});
