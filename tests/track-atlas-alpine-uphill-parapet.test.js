import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { createSceneryKit } from '../src/world-tour-scenery.js';
import { trackFrame } from '../src/track-paths.ts';

test('Uphill Alpine has a low valley stone wall on the side opposite each retaining wall',()=>{
  const kit=createSceneryKit();
  try{
    for(const [chunk,side] of [[2,1],[8,1],[11,1],[19,-1]]){
      for(const low of [true,false]){
        const root=kit.terrain('alpine',chunk,low);
        try{
          assert.equal(root.children.length,2,'there is no extra terrain draw');
          const g=root.children[side>0?1:0].geometry,stock=(low?7:11)*4;
          const pos=g.getAttribute('position');
          assert.ok(pos.count>stock,'the open shoulder should carry a low parapet');
          assert.ok(g.index.count/3<=330,'bound the cost of the stone row');
          const f=trackFrame('alpine',chunk*120+60,true),right=new Vector3(...f.right);
          const up=new Vector3(...f.up),v=new Vector3(),rise=[];
          for(let i=stock;i<pos.count;i++){
            v.fromBufferAttribute(pos,i).sub(f.point);
            const lane=v.dot(right)*side;
            assert.ok(lane>15.0&&lane<22.5,'the wall stays outside normal lanes');
            rise.push(v.dot(up));
          }
          assert.ok(Math.max(...rise)>0.50&&Math.max(...rise)<2.45,'short wall leaves the mountain vista open');
        } finally {for(const m of root.children)m.geometry.dispose();}
      }
    }
  }finally{kit.dispose();}
});

test('Uphill Alpine parapet joints stay continuous across both terrain LODs',()=>{
  const kit=createSceneryKit(), seam=360, f=trackFrame('alpine',seam,true);
  const forward=new Vector3(...f.forward),v=new Vector3();
  try{
    for(const low of [true,false]){
      const rows=[2,3].map(chunk=>{
        const root=kit.terrain('alpine',chunk,low),g=root.children[1].geometry,p=g.getAttribute('position');
        try {
          const seamRows=[];
          for(let i=(low?7:11)*4;i<p.count;i++){
            v.fromBufferAttribute(p,i).sub(f.point);
            if(Math.abs(v.dot(forward))<.005)seamRows.push(v.toArray().map(n=>n.toFixed(4)).join(','));
          }
          return seamRows.sort();
        }finally{for(const m of root.children)m.geometry.dispose();}
      });
      assert.ok(rows[0].length>=4);
      assert.deepEqual(rows[0],rows[1]);
    }
  }finally{kit.dispose();}
});
