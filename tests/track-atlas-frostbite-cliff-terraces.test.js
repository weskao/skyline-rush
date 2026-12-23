import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildFrostbiteCliffTerraces } from '../src/courses/frostbite-cliff-terraces.ts';
import { createCorridorHeight,createFrostbiteRaceScene } from '../src/frostbite-race-scene.ts';
import { FROSTBITE_TRACK,frostbiteFrame } from '../src/courses/frostbite-race.ts';

test('ice-cliff terraces are seated against the real canyon wall and outside drivable corridors',()=>{
  const terrain=createCorridorHeight(),tiles=buildFrostbiteCliffTerraces(480,terrain);
  try{
    assert.ok(tiles.size>=6 && tiles.size<=22, `terrain tiles: ${tiles.size}`);
    const samples=[];
    for(let at=0;at<FROSTBITE_TRACK.length;at+=10){
      samples.push(frostbiteFrame(at).point);
      if(FROSTBITE_TRACK.sections.some(s=>s.span&&at>=s.from&&at<=s.to))samples.push(frostbiteFrame(at,true).point);
    }
    let total=0, seats=0;
    for(const geo of tiles.values()){
      const positions=geo.getAttribute('position'),colors=geo.getAttribute('color');
      assert.equal(colors.count,positions.count);
      total+=geo.index.count/3;
      for(let i=0;i<positions.count;i++){
        const x=positions.getX(i),z=positions.getZ(i);
        assert.ok(samples.every(p=>Math.hypot(x-p.x,z-p.z)>22));
        if(positions.getY(i)<terrain(x,z)-.4)seats++;
      }
    }
    assert.ok(seats>30,'supports are planted into the existing ice');
    assert.equal(total,1380+115+1495,'budget: 60 original terraces, five outer shelves and 65 ledges between the anchored hairpins, 23 triangles each');
  }finally{for(const g of tiles.values())g.dispose();}
});

test('Frostbite cliffs are joined into the existing opaque terrain batches',()=>{
  const race=createFrostbiteRaceScene(new THREE.Scene());
  try{
    const cliffs=[];
    race.group.traverse(obj=>{if(obj.isMesh&&Number.isInteger(obj.geometry.userData.cliffTerraceStart))cliffs.push(obj);});
    assert.ok(cliffs.length>=6);
    assert.equal(new Set(cliffs.map(c=>c.material)).size,1);
    for(const mesh of cliffs){
      assert.equal(mesh.name,'canyon-terrain');
      assert.equal(mesh.parent.children.length,1);
      assert.equal(mesh.material.transparent,false);
      assert.equal(mesh.material.depthWrite,true);
    }
  }finally{race.dispose();}
});

test('snow caps run along glacial ledges instead of pinching into disconnected tips',()=>{
  const terrain=createCorridorHeight(), tiles=buildFrostbiteCliffTerraces(480,terrain);
  const diameter=(p,start)=>{
    let length=0;
    for(let i=start;i<start+5;i++)for(let j=start;j<i;j++)
      length=Math.max(length,Math.hypot(p.getX(i)-p.getX(j),p.getZ(i)-p.getZ(j)));
    return length;
  };
  try{
    let caps=0;
    for(const mesh of tiles.values()){
      const p=mesh.attributes.position;
      assert.equal(p.count%15,0);
      for(let i=0;i<p.count;i+=15){
        const crown=diameter(p,i+10), foot=diameter(p,i);
        assert.ok(crown/foot>.86&&crown/foot<1.02,'preserve a long shelf top without exceeding its planted footprint');
        caps++;
      }
    }
    assert.ok(caps>25);
  }finally{for(const g of tiles.values())g.dispose();}
});

test('cliff strata mark only the exposed vertical ice, preserving snow caps and the original Low material',()=>{
  const race=createFrostbiteRaceScene(new THREE.Scene());
  try{
    const cliffs=[];
    race.group.traverse(mesh=>{
      if(mesh.isMesh&&Number.isInteger(mesh.geometry.userData.cliffTerraceStart))cliffs.push(mesh);
    });
    assert.ok(cliffs.length>=6);
    const low=cliffs[0].material;
    for(const mesh of cliffs){
      const geometry=mesh.geometry, start=geometry.userData.cliffTerraceStart;
      const uv=geometry.getAttribute('uv');
      assert.ok(uv.getY(start+5)<-.9,'exposed middle ring has an ice-only mask');
      for(let i=0;i<5;i++)assert.equal(uv.getY(start+10+i),0,'snow cap is unmarked');
      for(let i=0;i<start;i++)assert.ok(uv.getY(i)>=0,'ordinary terrain and waterfalls keep their original mask');
    }
    race.update(5925,'high');
    const detail=cliffs[0].material;
    assert.notEqual(detail,low);
    assert.ok(cliffs.every(mesh=>mesh.material===detail),'all cliffs reuse one opaque material');
    const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>\n#include <roughnessmap_fragment>'};
    detail.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/float exposedCliff = clamp\(-atlasCurtainUV\.y/);
    assert.match(shader.fragmentShader,/fwidth\(cliffShear\)/);
    race.update(5925,'low');
    assert.ok(cliffs.every(mesh=>mesh.material===low),'low visual is unchanged');
  }finally{race.dispose();}
});

test('the visible inside bank ahead of 5.371 km has grounded ice crests, not an empty snow horizon',()=>{
  const station=5520, ground=createCorridorHeight(),tiles=buildFrostbiteCliffTerraces(480,ground);
  const feet=[];
  try{
    for(const g of tiles.values()){
      const p=g.attributes.position;
      for(let i=0;i<p.count;i+=15){
        const midpoint=new THREE.Vector3();
        for(let corner=0;corner<5;corner++)
          midpoint.add(new THREE.Vector3().fromBufferAttribute(p,i+corner));
        midpoint.multiplyScalar(.2);
        for(let j=0;j<5;j++){
          const {point,right}=frostbiteFrame(station+(j-2)*21);
          const offset=57+j%3*4, x=point.x-right[0]*offset, z=point.z-right[2]*offset;
          if(Math.hypot(midpoint.x-x,midpoint.z-z)>.03)continue;
          for(let corner=0;corner<5;corner++){
            const foot=new THREE.Vector3().fromBufferAttribute(p,i+corner);
            assert.ok(foot.y<ground(foot.x,foot.z)-1.6,'the new rock foot remains buried');
          }
          const crown=Array.from({length:5},(_,k)=>p.getY(i+10+k));
          assert.ok(Math.max(...crown)>ground(x,z)+12,'glacier crest is raised behind the existing bank');
          feet.push(j);
        }
      }
    }
    assert.ok(new Set(feet).size>=4,'a real row of four or more crests frames the forward chase view');
  }finally{for(const g of tiles.values())g.dispose();}
});

test('the right hairpin slope near 6.110 km has low grounded glacier shelves before the flight deck',()=>{
  const ground=createCorridorHeight(),tiles=buildFrostbiteCliffTerraces(480,ground);
  const seen=new Set();
  try{
    for(const g of tiles.values()){
      const p=g.attributes.position;
      for(let i=0;i<p.count;i+=15){
        const mean=new THREE.Vector3();
        for(let k=0;k<5;k++)mean.add(new THREE.Vector3().fromBufferAttribute(p,i+k));
        mean.multiplyScalar(.2);
        for(let j=0;j<5;j++){
          const {point,right}=frostbiteFrame(6110+(j-2)*21);
          const x=point.x+right[0]*(57+j%3*4),z=point.z+right[2]*(57+j%3*4);
          if(Math.hypot(mean.x-x,mean.z-z)>=.04)continue;
          seen.add(j);
          for(let k=0;k<5;k++) assert.ok(p.getY(i+k)<ground(p.getX(i+k),p.getZ(i+k))-1.6);
          const crest=Math.max(...Array.from({length:5},(_,k)=>p.getY(i+10+k)))-ground(x,z);
          assert.ok(crest>5&&crest<16,'retain the open valley skyline');
        }
      }
    }
    assert.equal(seen.size,5,'fill the empty right slope, while leaving the air shortcut beyond the crest unchanged');
  }finally{for(const g of tiles.values())g.dispose();}
});

test('the canyon ahead of the chase view never falls back to bare snow slopes from 6.95 to 9.60 km', () => {
  const tiles = buildFrostbiteCliffTerraces(480, createCorridorHeight()), feet = [], bare = [];
  try {
    for (const { attributes: { position: p } } of tiles.values()) for (let i = 0; i < p.count; i += 15) {
      let x = 0, z = 0;
      for (let k = 0; k < 5; k++) { x += p.getX(i + k) / 5; z += p.getZ(i + k) / 5; }
      feet.push([x, z]);
    }
    // The crown shortcut deck fills the outside of the bend between 8.60 and 8.70 km.
    for (const [from, to] of [[4400, 4800], [6950, 8600], [8700, 9600]]) for (let s = from; s <= to; s += 25) {
      const { point, forward } = frostbiteFrame(s);
      const seen = feet.filter(([x, z]) => {
        const dx = x - point.x, dz = z - point.z, d = Math.hypot(dx, dz);
        return d > 40 && d < 320 && (dx * forward[0] + dz * forward[2]) / d > Math.cos(35 * Math.PI / 180);
      }).length;
      if (seen < 3) bare.push(s);
    }
    assert.deepEqual(bare, [], 'metres without three ice ledges inside the next 320 m');
  } finally { for (const g of tiles.values()) g.dispose(); }
});
