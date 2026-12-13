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
    assert.equal(found.length,8,'the extra shelter reuses an already dressed chunk');
    assert.equal(found.reduce((n,m)=>n+m.count-m.userData.canopyFirstInstance,0),99);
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

test('the open midcity right-hand service deck has a taller opaque canopy and clears all routes',()=>{
  const id='downcity-s',name='stormline:buildings:'+id;
  const high=createStormlineChunk(id,600,900,sampleStormlineRoad,'high');
  const mid=createStormlineChunk(id,600,900,sampleStormlineRoad,'medium');
  const low=createStormlineChunk(id,600,900,sampleStormlineRoad,'low');
  const road=PLAYABLE_COURSE_GRAPH.edges.flatMap(e=>Array.from({length:Math.ceil(stormlineRuntimeLength(e.id)/8)+1},(_,i)=>({
    point:sampleStormlineRoad(e.id,Math.min(i*8,stormlineRuntimeLength(e.id))).point, width:e.width,
  })));
  const m=new Matrix4(),p=new Vector3();
  try {
    const f=sampleStormlineRoad(id,684),centre=new Vector3(...f.point),right=new Vector3(...f.right);
    for(const c of [high,mid]){
      const batch=c.group.getObjectByName(name), {canopyFirstInstance,canopyStations}=batch.userData;
      const i=canopyStations.indexOf(684);
      assert.ok(i>=0,'from 7.725 km, add a visible deck ahead on the right');
      const first=canopyFirstInstance+i*11;
      assert.equal(c.group.children.filter(x=>x.name===name).length,1);
      assert.ok(!batch.material.transparent&&batch.material.depthWrite);
      assert.equal(batch.geometry.attributes.atlasStormFacade.getZ(first),-1);
      let highest=0,grounded=0;
      for(let n=first;n<first+11;n++){
        batch.getMatrixAt(n,m);
        for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5]){
          p.set(x,y,z).applyMatrix4(m);
          highest=Math.max(highest,p.y);
          if(Math.abs(p.y+.25)<.01)grounded++;
          assert.ok(p.clone().sub(centre).dot(right)>18,'nothing spans the playing ribbon');
          for(const site of road)
            assert.ok(Math.hypot(p.x-site.point[0],p.z-site.point[2])>site.width/2+7,'clear every ground and flight lane');
        }
      }
      assert.ok(highest>6.5 && highest<7.5,'raised mezzanine silhouette, no overhead crossing');
      assert.equal(grounded,16,'four deck supports meet the original city floor');
    }
    assert.equal(low.group.getObjectByName(name).userData.canopyStations,undefined);
  }finally{for(const c of [high,mid,low])c.dispose();}
});
