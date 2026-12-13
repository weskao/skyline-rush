import assert from 'node:assert/strict';
import test from 'node:test';
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { trackFrame } from '../src/track-paths.ts';
import { appendAlpineChuteScree } from '../src/alpine-chute-scree.ts';

const mesh=(a,b,side,low=false)=>{
 const p=[],i=[],c=[];
 appendAlpineChuteScree(p,i,c,a,b,side,low);
 return {p,i,c};
};
test('Alpine scree stays on the uphill chute outside the shoulder with stable LOD silhouettes',()=>{
 assert.deepEqual(mesh(5880,6000,-1).p,[]);
 assert.deepEqual(mesh(6300,6420,1).p,[]);
 assert.deepEqual(mesh(7800,8400,1).p,[]);
 for(const [a,b,side] of [[5880,6000,1],[6360,6480,-1],[7200,7320,-1]]){
   const high=mesh(a,b,side),low=mesh(a,b,side,true);
   assert.ok(low.i.length>0&&high.i.length>low.i.length&&high.i.length/3<=200);
   assert.equal(high.p.length,high.c.length);
   assert.ok(high.i.every(i=>i>=0&&i<high.p.length/3));
   assert.deepEqual(mesh(a,b,side),high);
   // Every low-quality boulder survives unchanged among the denser high options.
   for(let i=0;i<low.p.length;i+=3)
     assert.ok(high.p.some((v,j)=>j%3===0&&v===low.p[i]&&high.p[j+1]===low.p[i+1]&&high.p[j+2]===low.p[i+2]));
   const stations=Array.from({length:b-a+5},(_,i)=>trackFrame('alpine',a-2+i,true));
   const p=new Vector3(),d=new Vector3(),axis=new Vector3();
   for(let i=0;i<high.p.length;i+=3){
      p.fromArray(high.p,i);
      let best=[Infinity,0];
      for(const f of stations){
        d.copy(p).sub(f.point);
        const along=Math.abs(d.dot(axis.fromArray(f.forward)));
        if(along<best[0]) best=[along,d.dot(axis.fromArray(f.right))*side];
      }
      assert.ok(best[1]>17,`scree within driving shoulder: ${best[1]}m`);
   }
 }
});

test('Scree chunks own each rock once and add no separate terrain draw',()=>{
 const a=5880,b=6000,mid=5940;
 const one=mesh(a,b,1),left=mesh(a,mid,1),right=mesh(mid,b,1);
 assert.deepEqual(one.p,[...left.p,...right.p]);
 assert.deepEqual(one.c,[...left.c,...right.c]);
 assert.deepEqual(one.i,[...left.i,...right.i.map(v=>v+left.p.length/3)]);
 const kit=createSceneryKit();
 try {
   const group=kit.terrain('alpine',49,false,true,null,true,true);
   assert.equal(group.children.length,1);
   assert.equal(group.children[0].material.vertexColors,true);
   assert.ok(group.children[0].geometry.attributes.position.count>88);
   for(const terrain of group.children)terrain.geometry.dispose();
 }finally{kit.dispose();}
});

test('Scree skirts reach the drawn slope even at the coarse LOD, with granite still exposed',()=>{
  const kit=createSceneryKit(), material=new MeshBasicMaterial({side:DoubleSide}), down=new Vector3(0,-1,0);
  try{
    let exposed=0,tops=0;
    for(const low of [true,false])for(let chunk=48;chunk<=65;chunk++)for(const side of [-1,1]){
      const {p}=mesh(chunk*120,(chunk+1)*120,side,low);
      if(!p.length)continue;
      const banks=[];
      try{
        for(const n of [chunk-1,chunk,chunk+1]){
          const root=kit.terrain('alpine',n,low);
          const g=root.children[side>0?1:0].geometry,c=g.userData.baseTerrainVertices;
          const geo=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(g.attributes.position.array.slice(0,c*3),3));
          const faces=[];
          for(let j=0;j<g.index.count;j+=3){
            const f=[g.index.getX(j),g.index.getX(j+1),g.index.getX(j+2)];
            if(f.every(v=>v<c)) faces.push(...f);
          }
          geo.setIndex(faces);
          banks.push(new Mesh(geo,material));
          root.children.forEach(o=>o.geometry.dispose());
        }
        for(let i=0;i<p.length;i+=3){
          const [x,y,z]=p.slice(i,i+3);
          const hits=new Raycaster(new Vector3(x,y+10,z),down,0,30).intersectObjects(banks);
          assert.ok(hits[0],'the slope must be beneath each part');
          const delta=y-hits[0].point.y;
          if(i%18<12)assert.ok(delta<.05,`rock base floats ${delta.toFixed(2)}m above LOD terrain`);
          else {tops++;if(delta>.16)exposed++;}
        }
      }finally{banks.forEach(b=>b.geometry.dispose());}
    }
    assert.ok(tops>100&&exposed/tops>.95,'do not bury the visible granite ridges');
  }finally{kit.dispose();material.dispose();}
});

test('The finite snow chute clears duplicate giant rock-cuts and disconnected decorative rails',async()=>{
 const {detailPlan,landmarkSafePlan,roadObstacles}=await import('../src/world-tour-scene.js');
 const {isSolidProp}=await import('../src/world-tour-scenery.js');
 const obsolete=i=>['rock-cut','rail-track'].includes(i.kind)&&i.distance>=5800&&i.distance<7880&&!isSolidProp(i);
 let removed=0;
 for(let chunk=44;chunk<=71;chunk++){
    const stock=landmarkSafePlan('alpine',chunk,false,true);
    const newer=detailPlan('alpine',chunk,'high',true,true);
    removed+=stock.filter(obsolete).length;
    const aLaterRidgeFrontage=i=>i.side===-1&&i.kind==='maintenance-hut'&&Math.round(i.distance)===8623;
    assert.deepEqual(newer,stock.filter(i=>!obsolete(i)).map(i=>aLaterRidgeFrontage(i)?{...i,kind:'rock-cut'}:i));
    assert.deepEqual(detailPlan('alpine',chunk,'high',true,false),stock);
 }
 assert.ok(removed>30);
 assert.deepEqual(roadObstacles('alpine'),[]);
});
