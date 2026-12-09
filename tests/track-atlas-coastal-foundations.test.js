import test from 'node:test';
import assert from 'node:assert/strict';
import { createSceneryKit, terrainHeight } from '../src/world-tour-scenery.js';

test('coastal huts, seawalls, and individual pier posts are seated on the sloped ground without lifting decks',()=>{
  const kit=createSceneryKit();
  try{
    for(const kind of ['beach-hut','sea-wall','pier']) for(const station of [3375,7390,9510]) for(const lateral of [-32,36]){
      const group=kit.build('coastal',kind,1.1), side=Math.sign(lateral);
      const rise=terrainHeight('coastal',station,side,Math.abs(lateral));
      const n=kind==='pier'?6:1, upper=group.children.map(m=>m.position.y+m.scale.y*.5);
      kit.place(group,'coastal',station,lateral,rise);
      for(let i=0;i<group.children.length;i++){
        const mesh=group.children[i];
        assert.ok(Math.abs(mesh.position.y+mesh.scale.y*.5-upper[i])<1e-8,kind+' deck or roof moved');
        if(i>=n)continue;
        const floor=rise+(mesh.position.y-mesh.scale.y*.5)*group.scale.x;
        for(const x of [-.5,.5])for(const z of [-.5,.5]){
          const cross=lateral+(mesh.position.x+x*mesh.scale.x)*group.scale.x;
          const along=station-(mesh.position.z+z*mesh.scale.z)*group.scale.x;
          const ground=terrainHeight('coastal',along,side,Math.abs(cross));
          assert.ok(floor<ground-.25,`${kind} foundation floated at ${station}, ${lateral}`);
        }
      }
    }
  }finally{kit.dispose();}
});
