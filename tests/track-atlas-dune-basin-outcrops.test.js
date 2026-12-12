import test from 'node:test';
import assert from 'node:assert/strict';
import { createDuneTerrain } from '../src/courses/dune-tempest-terrain.ts';
import { sampleRoute } from '../src/course-route-frame.ts';
import { PLAYABLE_COURSE_GRAPH as graph } from '../src/courses/dune-tempest-runtime-adapter.ts';

test('Dune low fractured outcrops rise between the neutral shoulder and the large basin shelves',()=>{
  const terrain=createDuneTerrain();
  try {
    const tiles=new Map(terrain.group.children.map(mesh=>[`${mesh.position.x},${mesh.position.z}`,mesh]));
    const material=terrain.group.children[0].material;
    const edge='finish-sprint', half=graph.edges.find(e=>e.id===edge).width/2;
    const sample=(f,lane)=>{
      const x=Math.round((f.point[0]+f.right[0]*lane)/8)*8,z=Math.round((f.point[2]+f.right[2]*lane)/8)*8;
      const tx=Math.floor(x/192)*192,tz=Math.floor(z/192)*192;
      const tile=tiles.get(`${tx+96},${tz+96}`);
      assert.equal(tile.material,material);
      assert.equal(tile.geometry.index.count,24*24*6,'no new terrain triangles');
      const i=(z-tz)/8*25+(x-tx)/8;
      const { position, color }=tile.geometry.attributes;
      return {height:position.getY(i)-f.point[1], rgb:[color.getX(i),color.getY(i),color.getZ(i)]};
    };
    let ridges=0, clearBreaks=0;
    for(let s=150;s<900;s+=19){
      const f=sampleRoute(graph,edge,s);
      for(const side of [-1,1]){
        const verge=sample(f,side*(half+6));
        assert.deepEqual(verge.rgb,[1,1,1]);
        assert.ok(verge.height<.15,'leave the road shoulder below the existing deck');
        for(const offset of [30,35,40]){
          const {height,rgb:[r,g,b]}=sample(f,side*(half+offset));
          if(height>3.5&&height<8&&r<.78&&r>g&&g>b)ridges++;
          if(r>.88&&height<4)clearBreaks++;
        }
      }
    }
    assert.ok(ridges>=14&&ridges<82&&clearBreaks>14,`expected scattered angular stone, not a solid wall; found ${ridges} ridges/${clearBreaks} gaps`);
    let seams=0;
    for(const mesh of tiles.values())for(const axis of ['x','z']){
      const nx=mesh.position.x+(axis==='x'?192:0),nz=mesh.position.z+(axis==='z'?192:0);
      const adjacent=tiles.get([nx,nz].join(','));
      if(!adjacent||!(mesh.userData.basinOutcrop||adjacent.userData.basinOutcrop))continue;
      const a=mesh.geometry.attributes.position, b=adjacent.geometry.attributes.position;
      for(let row=0;row<25;row++){
        assert.equal(a.getY(axis==='x'?row*25+24:600+row),b.getY(axis==='x'?row*25:row));
        seams++;
      }
    }
    assert.ok(seams>1000,'checked affected shared edges in world coordinates');
    assert.equal(material.map,null);
  } finally { terrain.dispose(); }
});
