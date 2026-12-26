import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Scene} from 'three';
import {createStormlineRaceScene} from '../src/stormline-megacity-race-scene.ts';
import {STORMLINE_MEGACITY} from '../src/courses/stormline-megacity.ts';
import {STORMLINE_TRACK,stormlineFrame} from '../src/courses/stormline-megacity-race.ts';
import {STORMLINE_COURSE_GRAPH,sampleStormlineRoad,stormlineRoadLength} from '../src/courses/stormline-course-graph.ts';
import {SHORTCUT_HALF_WIDTH} from '../src/game.js';

// Towers are placed from their own street; two streets of this route run close enough to share a block.
test('no Stormline tower stands on another street or shortcut of the route',()=>{
  const lanes=[];
  for(const id of STORMLINE_COURSE_GRAPH.groundRoute){
    const half=STORMLINE_MEGACITY.edges.find(e=>e.id===id).width/2;
    for(let s=0;s<=stormlineRoadLength(id);s+=3){const p=sampleStormlineRoad(id,s).point;lanes.push([p[0],p[2],half,`${id} ${s} m`]);}
  }
  for(const cut of STORMLINE_TRACK.sections.filter(s=>s.type==='shortcut'))for(let s=cut.from;s<=cut.to;s+=3){
    const f=stormlineFrame(s);
    lanes.push([f.point.x+f.right[0]*cut.x,f.point.z+f.right[2]*cut.x,SHORTCUT_HALF_WIDTH,`shortcut ${s} m`]);
  }
  const scene=createStormlineRaceScene(new Scene()),matrix=new Matrix4(),towers=[],blocked=[];
  try{
    scene.group.traverse(o=>{
      if(!o.isInstancedMesh||!o.name.startsWith('stormline:buildings:'))return;
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,matrix);
        const e=matrix.elements;
        if(e[5]>30)towers.push({name:`${o.parent.name} #${i}`,x:e[12],z:e[14],w:e[0]/2,d:e[10]/2});
      }
    });
    assert.equal(towers.length,363,'every tower and yard mast stays in the skyline');
    for(const t of towers){
      let gap=Infinity,at='';
      for(const [x,z,half,name] of lanes){
        const d=Math.hypot(Math.max(0,Math.abs(t.x-x)-t.w),Math.max(0,Math.abs(t.z-z)-t.d))-half;
        if(d<gap){gap=d;at=name;}
      }
      if(gap<4)blocked.push(`${t.name}: ${gap.toFixed(1)} m from the kerb of ${at}`);
    }
    assert.deepEqual(blocked,[]);
  }finally{scene.dispose();}
});
