import test from 'node:test';
import assert from 'node:assert/strict';
import {Mesh,MeshStandardMaterial,Raycaster,Scene,Vector3} from 'three';
import {spruceGeometry} from '../src/aurora-fir-profile.ts';

test('finite firs have pockets of snow and exposed needles rather than three solid snow bands',()=>{
  const m=new MeshStandardMaterial(), needle=new Mesh(spruceGeometry(false,true),m);
  const snow=new Mesh(spruceGeometry(true,true),m), endless=spruceGeometry(true,false);
  try{
    assert.deepEqual(snow.geometry.index.array,endless.index.array,'same indexed cone budget');
    for(const y of [-.226,.048,.33]){
      let snowHits=0, greenHits=0;
      for(let i=0;i<56;i++){
        const a=i/56*2*Math.PI,d=new Vector3(Math.cos(a),0,Math.sin(a));
        const ray=new Raycaster(d.clone().multiplyScalar(1.9).setY(y),d.clone().negate(),0,4);
        const hit=ray.intersectObjects([needle,snow])[0];
        assert.ok(hit,'the crown still has a solid silhouette from each direction');
        if(hit.object===snow)snowHits++;else greenHits++;
      }
      assert.ok(snowHits>=11&&greenHits>=11,`vary exposed snow across each ring at ${y}: ${snowHits}/${greenHits}`);
    }
  }finally{needle.geometry.dispose();snow.geometry.dispose();endless.dispose();m.dispose();}
});


test('finite Aurora boughs form a lofted needle ring while keeping the same layered draws',async()=>{
  const {createClassicTrackScenery}=await import('../src/classic-track-scenery.ts');
  const {classicRoadRoute}=await import('../src/classic-road-routes.ts');
  const scenery=createClassicTrackScenery(new Scene()), route=classicRoadRoute('aurora');
  try{
    const snapshot=(quality,finite)=>{
      scenery.update('aurora',route,1120,quality,finite);
      const [needles,,snow]=scenery.groups.aurora.children;
      return [needles,snow].map(({geometry:g})=>({
        index:[...g.index.array],pos:[...g.attributes.position.array], id:g.id,
      }));
    };
    const low=snapshot('low',true),high=snapshot('high',true),medium=snapshot('medium',true);
    assert.equal(high[0].index.length/3,low[0].index.length/3+28,
      'the two broad lower skirts need a contour ring; keep the tip economical');
    assert.ok(high[0].pos.length>low[0].pos.length);
    assert.deepEqual(high[1].index,low[1].index,'the snow keeps its original mesh budget');
    assert.equal(high[1].pos.length,low[1].pos.length);
    const drops=high[1].pos.filter((y,j)=>j%3===1 && y<low[1].pos[j]-.03);
    assert.ok(drops.length>=9,'authored medium/high snow keeps its irregular lower silhouette');
    assert.equal(high[0].id,medium[0].id,'medium and high reuse the detailed needles');
    assert.equal(high[1].id,medium[1].id,'medium and high reuse the detailed snow');
    const flank=(snapshot,layer)=>{
      const p=snapshot[layer].pos;
      return Math.max(...p.filter((_,i)=>i%3===0).map(Math.abs),...p.filter((_,i)=>i%3===2).map(Math.abs));
    };
    assert.ok(flank(high,0)<=flank(low,0)+.03,'branch folds must not extend the horizontal envelope');
    assert.deepEqual(snapshot('low',true).map(x=>x.pos),low.map(x=>x.pos),'switching back restores the original Low');
    const endless=snapshot('high',false),stock=spruceGeometry(false);
    try{assert.deepEqual(endless[0].pos,[...stock.attributes.position.array]);}finally{stock.dispose();}
  }finally{scenery.dispose();}
});
