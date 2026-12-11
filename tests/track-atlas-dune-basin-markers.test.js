import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { createDuneTempestVisualChunk } from '../src/courses/dune-tempest-chunk.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';
import { routeLength, sampleRoute } from '../src/course-route-frame.ts';

const length=id=>routeLength(graph,id), sample=(id,s)=>sampleRoute(graph,id,s);
const bends=[['sandstorm-climb',235],['natural-arch-pass',485],['natural-arch-pass',755],['stone-ring-outlet',79]];
test('the four sheltered-basin bends add tangible chevrons to the opaque shoulder; Low restores the original draw range',()=>{
  const scene=new Scene();
  for(const [edge,at] of bends){
    const from=at-36,to=at+12;
    const chunk=createDuneTempestVisualChunk(scene,edge,from,to,length,sample,'high');
    try{
      const shoulder=chunk.group.getObjectByName('Dune shoulder');
      assert.equal(chunk.group.children.filter(x=>x.name==='Dune shoulder').length,1);
      assert.ok(shoulder.material.vertexColors && !shoulder.material.transparent && shoulder.material.depthWrite);
      const geom=shoulder.geometry, all=geom.index.count, coords=geom.attributes.position;
      chunk.update(0,'low',false);
      const bare=geom.drawRange.count;
      assert.ok(Number.isInteger(bare) && bare<all && bare>0);
      const addonIndices=Array.from(geom.index.array.slice(bare));
      assert.ok(addonIndices.length>=3*3*2*3 && addonIndices.length<=3*20*3);
      const unique=new Set(addonIndices);
      const early=sample(edge,at-25), late=sample(edge,at+38);
      const sign=-Math.sign(early.right.reduce((dot,d,i)=>dot+d*late.forward[i],0));
      for(const v of unique) {
        const x=coords.getX(v),z=coords.getZ(v);
        let nearest=Infinity;
        for(const e of graph.edges)for(let s=0;s<length(e.id);s+=2){
          const f=sample(e.id,s);
          nearest=Math.min(nearest,Math.hypot(f.point[0]-x,f.point[2]-z)-f.width/2);
        }
        assert.ok(nearest>2.5,'chevron enters a drivable or flight corridor');
        const middle=sample(edge,at-9);
        assert.ok(sign*(middle.right[0]*(x-middle.point[0])+middle.right[2]*(z-middle.point[2]))>middle.width/2);
      }
      for(const tier of ['medium','high','low','high']){
        chunk.update(0,tier,false);
        assert.equal(shoulder.geometry,geom);
        assert.equal(geom.drawRange.count,tier==='low'?bare:all);
      }
    }finally{chunk.dispose();}
  }
});
