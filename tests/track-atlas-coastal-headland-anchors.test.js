import test from 'node:test';
import assert from 'node:assert/strict';
import { createSceneryKit, terrainHeight } from '../src/world-tour-scenery.js';
import { trackFrame } from '../src/track-paths.ts';

test('Coastal Horizon cliff-side anchor assemblies add only geometry to the existing paired bank',()=>{
  const kit=createSceneryKit(), chunk=28, station=3384;
  const fresh=(low=false,runout=false,finiteDetails=!runout)=>kit.terrain('coastal',chunk,low,runout,null,true,finiteDetails);
  const roots=[fresh(),fresh(true),fresh(false,true),fresh(false,true,true)];
  try{
    const [main,low,endless,finiteWithRunout]=roots.map(root=>{
      assert.equal(root.children.length,1,'one existing paired bank pass');
      return root.children[0].geometry;
    });
    const base=88;
    assert.equal(main.attributes.position.count,base+24,'one three-part rail foot/anchor in the headland tile');
    assert.equal(main.attributes.color.count,base+24);
    assert.equal(main.attributes.coastalRelief.count,base+24);
    assert.ok(main.attributes.coastalRelief.array.slice(base).every(x=>x===0),'do not shade metal as cliff rock');
    assert.equal(low.attributes.position.count,56);
    assert.equal(endless.attributes.position.count,base);
    assert.deepEqual(finiteWithRunout.attributes.position.array,main.attributes.position.array,
      'finite race keeps its anchors while streaming the road beyond the finish');
    const route=trackFrame('coastal',station,true),p=main.attributes.position;
    const local=(i,v)=> (p.getX(i)-route.point.x)*v[0]+(p.getY(i)-route.point.y)*v[1]+(p.getZ(i)-route.point.z)*v[2];
    const points=Array.from({length:24},(_,j)=>j+base);
    assert.ok(points.every(i=>local(i,route.right)>13.3),'be certain all anchors remain outside the driving ribbon');
    const bottom=Math.min(...points.slice(0,8).map(i=>local(i,route.up)));
    assert.ok(bottom<terrainHeight('coastal',station,1,16.5)-.25,'foot sinks below the underlying seaward rock');
  }finally{
    roots.forEach(r=>r.children.forEach(mesh=>mesh.geometry.dispose()));
    kit.dispose();
  }
});
