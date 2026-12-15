import test from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from 'three';
import { createSceneryKit, terrainHeight } from '../src/world-tour-scenery.js';
import { detailPlan } from '../src/world-tour-scene.js';
import { solidParts } from '../src/world-tour-solid-parts.js';
import { useAuthoredStaticProp } from '../src/world-tour-detail-plan.js';

test('detailed non-solid Alpine rock cuts have no exposed foundation slabs at the actual uphill, rail-gallery and ridge views',()=>{
  const kit=createSceneryKit();
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,250);
  const targets=new Set([2298,2327,2380,2451,3190,3255,3436,3464,3501,3647,3672,3706,3770,8504,8656,8686,9982]);
  const seen=new Set();
  try{
    for(const chunk of [19,20,26,27,28,29,30,31,70,72,83]){
      const banks=[chunk-1,chunk,chunk+1].map(n=>kit.terrain('alpine',n,false,true,null,true,true));
      for(const bank of banks)bank.updateMatrixWorld(true);
      try{
        const items=detailPlan('alpine',chunk,'high',true,true);
        for(const item of items){
          const station=Math.round(item.distance);
          if(item.kind!=='rock-cut'||!targets.has(station)||solidParts('alpine',item).length)continue;
          seen.add(station);
          const rise=terrainHeight('alpine',item.distance,item.side,item.offset);
          const placed=kit.place(kit.build('alpine','rock-cut',item.size,true),'alpine',item.distance,item.offset*item.side,rise,true);
          assert.equal(placed.children[0].name,'Alpine granite facet');
          placed.updateMatrixWorld(true);
          for(const x of [-.48,0,.48])for(const z of [-.48,0,.48]){
            const lip=placed.children[3].localToWorld(new Vector3(x,.5,z));
            ray.ray.origin.set(lip.x,lip.y+150,lip.z);
            const hit=ray.intersectObjects(banks,true)[0];
            assert.ok(hit&&hit.point.y-lip.y>.2,`visible dark foot at ${station} m`);
          }
          for(const facet of placed.children.slice(0,3)){
            const center=facet.getWorldPosition(new Vector3());
            ray.ray.origin.set(center.x,center.y+150,center.z);
            const hit=ray.intersectObjects(banks,true)[0];
            assert.ok(hit&&center.y>=hit.point.y-2&&center.y-hit.point.y<facet.scale.y*item.size*.55,'placed rock stays partly exposed from the slope');
          }
        }
      }finally{for(const bank of banks)bank.traverse(o=>o.geometry?.dispose());}
    }
    assert.deepEqual(seen,targets);
  }finally{kit.dispose();}
});

test('the full Alpine pine trunk rim is seated, not only its centre point on a tilted bank',()=>{
  const kit=createSceneryKit(),ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,250);
  const want=new Set([2321,2358,8571]),seen=new Set();
  try{
    for(const chunk of [19,71]){
      const bank=[chunk-1,chunk,chunk+1].map(n=>kit.terrain('alpine',n,false,true,null,true,true));
      for(const g of bank)g.updateMatrixWorld(true);
      try{
        for(const item of detailPlan('alpine',chunk,'high',true,true)){
          const s=Math.round(item.distance);
          if(item.kind!=='pine'||!want.has(s)||item.side!==-1)continue;
          seen.add(s);
          const rise=terrainHeight('alpine',item.distance,item.side,item.offset);
          const place=(authored,finite)=>kit.place(kit.build('alpine','pine',item.size,authored),'alpine',item.distance,item.side*item.offset,rise,finite);
          const detail=place(true,true),plain=place(false,true),endless=place(true,false);
          assert.equal(plain.children[0].scale.y,endless.children[0].scale.y);
          for(let i=1;i<detail.children.length;i++)assert.deepEqual(detail.children[i].position.toArray(),plain.children[i].position.toArray(),'unchanged crown');
          detail.updateMatrixWorld(true);
          const root=detail.children[0],p=root.geometry.getAttribute('position');
          for(let i=0;i<p.count;i++){
            if(p.getY(i)>-.49)continue;
            const bottom=root.localToWorld(new Vector3().fromBufferAttribute(p,i));
            ray.ray.origin.copy(bottom).y+=150;
            const hit=ray.intersectObjects(bank,true)[0];
            assert.ok(hit&&hit.point.y-bottom.y>.14,`outer trunk rim must meet the drawn slope at ${s} m`);
          }
        }
      }finally{for(const g of bank)g.traverse(o=>o.geometry?.dispose());}
    }
    assert.deepEqual(seen,want);
  }finally{kit.dispose();}
});

test('all 111 finite detailed pine rings meet the triangulated terrain envelope',()=>{
  const kit=createSceneryKit(),ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,300);
  let count=0, previouslyExposed=0;
  try{
    for(let chunk=0;chunk<=85;chunk++){
      const rows=detailPlan('alpine',chunk,'high',true,true).filter(item=>item.kind==='pine'&&!solidParts('alpine',item).length);
      const key=item=>[item.distance,item.side,item.offset,item.size].join(':');
      const highKeys=new Set(rows.map(key));
      for(const item of rows)assert.equal(useAuthoredStaticProp('alpine',item,'high',true,solidParts),true);
      for(const item of detailPlan('alpine',chunk,'medium',true,true).filter(o=>o.kind==='pine'&&!solidParts('alpine',o).length)){
        assert.ok(highKeys.has(key(item)),'every Medium root uses the same High contact');
        assert.equal(useAuthoredStaticProp('alpine',item,'medium',true,solidParts),true);
      }
      for(const item of detailPlan('alpine',chunk,'low',true,true).filter(o=>o.kind==='pine')){
        assert.equal(useAuthoredStaticProp('alpine',item,'low',true,solidParts),false);
        assert.equal(useAuthoredStaticProp('alpine',item,'high',false,solidParts),false);
      }
      if(!rows.length)continue;
      const banks=[Math.max(0,chunk-1),chunk,chunk+1]
        .map(i=>kit.terrain('alpine',i,false,true,null,true,true)).filter(Boolean);
      banks.forEach(bank=>bank.updateMatrixWorld(true));
      try{
        for(const item of rows){
          const rise=terrainHeight('alpine',item.distance,item.side,item.offset);
          const outermostGap=authored=>{
            const pine=kit.place(kit.build('alpine','pine',item.size,authored),'alpine',item.distance,item.side*item.offset,rise,true);
            pine.updateMatrixWorld(true);
            const trunk=pine.children[0],vertices=trunk.geometry.getAttribute('position'),world=new Vector3();
            let largest=-Infinity;
            for(let i=0;i<vertices.count;i++){
              if(vertices.getY(i)>-.49)continue;
              trunk.localToWorld(world.fromBufferAttribute(vertices,i));
              ray.ray.origin.copy(world).y+=150;
              const hit=ray.intersectObjects(banks,true)[0];
              assert.ok(hit,'contact ray must hit real geometry');
              largest=Math.max(largest,world.y-hit.point.y);
            }
            return largest;
          };
          if(outermostGap(false)>.02)previouslyExposed++;
          assert.ok(outermostGap(true)<=.02,`rim above slope at ${item.distance}`);
          count++;
        }
      }finally{banks.forEach(o=>o.traverse(row=>row.geometry?.dispose()));}
    }
    assert.equal(count,111);
    assert.equal(previouslyExposed,70);
  }finally{kit.dispose();}
});
