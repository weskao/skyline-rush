import assert from 'node:assert/strict';
import test from 'node:test';
import { createDuneTerrain } from '../src/courses/dune-tempest-terrain.ts';
import { sampleRoute } from '../src/course-route-frame.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';

test('Dune sheltered basin has mottled iron crust outside the untouched gravel shoulder',()=>{
  const terrain=createDuneTerrain();
  const edge='finish-sprint', half=graph.edges.find(e=>e.id===edge).width/2, variants=new Set();
  try{
    const tiles=new Map(terrain.group.children.map(m=>[`${m.position.x},${m.position.z}`,m]));
    const material=terrain.group.children[0].material;
    assert.ok(terrain.group.children.every(m=>m.material===material&&m.material.map===null));
    const at=(f,lane)=>{
      const x=Math.round((f.point[0]+f.right[0]*lane)/8)*8,z=Math.round((f.point[2]+f.right[2]*lane)/8)*8;
      const tx=Math.floor(x/192)*192,tz=Math.floor(z/192)*192,c=tiles.get(`${tx+96},${tz+96}`).geometry.attributes.color;
      const i=(z-tz)/8*25+(x-tx)/8;
      return [c.getX(i),c.getY(i),c.getZ(i)];
    };
    let iron=0;
    for(let local=150;local<900;local+=35){
      const f=sampleRoute(graph,edge,local);
      assert.deepEqual(at(f,0),[1,1,1]);
      for(const side of [-1,1]){
        assert.deepEqual(at(f,side*(half+6)),[1,1,1]);
        for(const outside of [21,27,34,40]){
          const [r,g,b]=at(f,side*(half+outside));
          if(r>.80&&r<.995&&g<r-.04&&b<g-.04){
            iron++;
            variants.add(b.toFixed(2));
          }
        }
      }
    }
    assert.ok(iron>45&&variants.size>10,'read distinct sheltered iron crust and silt patches outside the road');
    const rgb=(g,i)=>{const c=g.attributes.color;return [c.getX(i),c.getY(i),c.getZ(i)];};
    const crust=([r,g,b])=>{
      const shade=(1-r)/.14;
      return r<.965&&Math.abs(g-(1-.34*shade))<1e-5&&Math.abs(b-(1-.56*shade))<1e-5;
    };
    let seams=0;
    for(const mesh of terrain.group.children)for(const axis of ['x','z']){
      const nx=mesh.position.x+(axis==='x'?192:0),nz=mesh.position.z+(axis==='z'?192:0);
      const adjacent=tiles.get(`${nx},${nz}`);
      if(!adjacent)continue;
      for(let row=0;row<25;row++){
        const a=rgb(mesh.geometry,axis==='x'?row*25+24:600+row);
        const b=rgb(adjacent.geometry,axis==='x'?row*25:row);
        if(crust(a)||crust(b)){seams++;assert.deepEqual(a,b,'absolute colour at shared terrain tile edge');}
      }
    }
    assert.ok(seams>10,'exercise actual coloured shared edges');
  }finally{terrain.dispose();}
});
