import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Raycaster, Scene, Vector3 } from 'three';
import { createMonsoonRuinsRaceScene } from '../src/monsoon-ruins-race-scene.ts';
import { createMonsoonRuinsChunk } from '../src/courses/monsoon-ruins-scene.ts';
import { monsoonTerrainHeight, sampleMonsoonRoute } from '../src/courses/monsoon-ruins.ts';

const inspect = (chunk, start, end, stock = false) => {
  const batches = [];
  chunk.group.traverse(node => { if (node.name === 'monsoon-wind-swaying-fern') batches.push(node); });
  assert.equal(batches.length, 1, 'reuse the existing fern draw');
  const [ferns] = batches;
  const { geometry } = ferns;
  assert.equal(geometry.type, 'BufferGeometry', 'broad blade silhouettes, not a cone');
  assert.equal(geometry.index.count / 3, 10, 'no additional triangles over the cone batch');
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  assert.ok(box.min.y >= 0 && box.max.y > .5 && box.max.y < 1.7);
  assert.ok(box.max.x - box.min.x > 2 && box.max.z - box.min.z > 2);
  const position = new Vector3(), matrix = new Matrix4();
  chunk.update(0, true, stock ? 'low' : undefined);
  assert.equal(ferns.count, 12);
  for (let i=0;i<ferns.count;i++) {
    ferns.getMatrixAt(i, matrix);
    position.setFromMatrixPosition(matrix);
    // Use the established plant slot, not an approximate inverse projection:
    // a sharp polyline bend can make another nearby frame look equally valid.
    const seeded = n => {
      const hash = Math.sin(n * 127.1 + 78.233) * 43758.5453;
      return hash - Math.floor(hash);
    };
    const station = start + (end - start) * seeded(i * 8 + start);
    const lateral = (i % 2 ? 1 : -1) * ((start + end) / 2 >= 9246 ? 20 + 6 * seeded(station + i * 19) : 23);
    const { point, right } = sampleMonsoonRoute('ground',station);
    assert.ok(Math.abs(position.x - (point[0] + right[0] * lateral)) < .002);
    assert.ok(Math.abs(position.z - (point[2] + right[2] * lateral)) < .002);
    const embed=(start+end)/2<2613 || (start+end)/2>=9246 ? .025 : .145;
    assert.ok(Math.abs(position.y-monsoonTerrainHeight(station,lateral)+embed)<.002);
  }
  return ferns;
};

test('the rainy ridge uses broad slopeside fern blades rooted to its actual verge within the original draw and triangle budgets',()=>{
  const ground=createMonsoonRuinsChunk({from:12240,to:12480,quality:'high'});
  const low=createMonsoonRuinsChunk({from:12240,to:12480,quality:'low'});
  try {
    const batch=inspect(ground,12240,12480);
    const first=new Matrix4(), later=new Matrix4();
    batch.getMatrixAt(2,first);
    ground.update(2,false);
    batch.getMatrixAt(2,later);
    assert.notDeepEqual(first.elements,later.elements, 'retain subtle ambient motion');
    ground.update(7,true);
    batch.getMatrixAt(2,later);
    assert.deepEqual(first.elements,later.elements, 'reduced motion preserves the grounded static silhouette');
    assert.equal(low.group.getObjectByName('monsoon-wind-swaying-fern'),undefined);
  } finally { ground.dispose();low.dispose(); }
});

test('consecutive ridge chunks share one vertex buffer until the last live batch exits',()=>{
  const one=createMonsoonRuinsChunk({from:12000,to:12240,quality:'high'});
  const two=createMonsoonRuinsChunk({from:12240,to:12480,quality:'medium'});
  const fern=c=>c.group.getObjectByName('monsoon-wind-swaying-fern');
  try {
    assert.strictEqual(fern(one).geometry,fern(two).geometry,'share one authored mesh across streamed chunks');
    let released=0;
    const shared=fern(two).geometry;
    shared.addEventListener('dispose',()=>released++);
    one.dispose();
    assert.equal(released,0,'the adjacent visible chunk is still a user');
    two.update(4,false,'low');
    assert.equal(fern(two).visible,true,'keep existing visibility when switching an already loaded scene to Low');
    two.update(4,false,'medium');
    assert.equal(fern(two).visible,true);
    two.dispose();
    two.dispose();
    assert.equal(released,1);
    const replacement=createMonsoonRuinsChunk({from:12240,to:12480,quality:'medium'});
    try { assert.notStrictEqual(fern(replacement).geometry,shared); } finally { replacement.dispose(); }
  } finally { one.dispose(); two.dispose(); }
});


test('all Monsoon ground sections replace cone stand-ins with the same grounded 10-triangle ferns',()=>{
  const first=createMonsoonRuinsChunk({from:480,to:720,quality:'high'});
  const late=createMonsoonRuinsChunk({from:12240,to:12480,quality:'high'});
  const between=createMonsoonRuinsChunk({from:3120,to:3360,quality:'high'});
  const low=createMonsoonRuinsChunk({from:480,to:720,quality:'low'});
  try {
    const fern=inspect(first,480,720,true);
    assert.equal(fern.geometry,late.group.getObjectByName('monsoon-wind-swaying-fern').geometry);
    assert.equal(inspect(between,3120,3360).geometry,fern.geometry);
    assert.equal(low.group.getObjectByName('monsoon-wind-swaying-fern'),undefined);
    const a=new Matrix4(),b=new Matrix4();
    first.update(2,false);fern.getMatrixAt(3,a);
    first.update(3.375,false);fern.getMatrixAt(3,b);
    assert.notDeepEqual(a.elements,b.elements);
    first.update(2,true);fern.getMatrixAt(3,a);
    first.update(3.375,true);fern.getMatrixAt(3,b);
    assert.deepEqual(a.elements,b.elements);
  }finally{[first,late,between,low].forEach(o=>o.dispose());}
});

test('court and gorge reuse terrain-rooted ferns at Medium with normal and reduced sway',()=>{
  const court=createMonsoonRuinsChunk({from:5040,to:5280,quality:'medium'});
  const gorge=createMonsoonRuinsChunk({from:6480,to:6720,quality:'medium'});
  const low=createMonsoonRuinsChunk({from:5040,to:5280,quality:'low'});
  try {
    const bench=inspect(court,5040,5280), waterfall=inspect(gorge,6480,6720);
    assert.strictEqual(bench.geometry,waterfall.geometry);
    assert.ok(bench.instanceColor && waterfall.instanceColor);
    assert.equal(low.group.getObjectByName('monsoon-wind-swaying-fern'),undefined);
    const rest=new Matrix4(),other=new Matrix4();
    bench.getMatrixAt(3,rest);
    court.update(2,false); bench.getMatrixAt(3,other);
    assert.notDeepEqual(rest.elements,other.elements);
    court.update(3,true); bench.getMatrixAt(3,other);
    assert.deepEqual(rest.elements,other.elements);
  } finally { [court,gorge,low].forEach(x=>x.dispose()); }
});

test('all 336 new middle-section plant roots touch the rendered terrain triangles',()=>{
  const world=new Vector3(), matrix=new Matrix4(), down=new Vector3(0,-1,0);
  const ray=new Raycaster(new Vector3(),down,0,60);
  let checked=0;
  for(let from=2640;from<9360;from+=240){
    const chunk=createMonsoonRuinsChunk({from,to:from+240,quality:'medium'});
    try{
      const fern=chunk.group.getObjectByName('monsoon-wind-swaying-fern');
      const banks=chunk.group.children.filter(node=>node.name==='monsoon-jungle-river-valley-terrain');
      chunk.update(0,true);chunk.group.updateMatrixWorld(true);
      for(let i=0;i<fern.count;i++){
        fern.getMatrixAt(i,matrix);world.setFromMatrixPosition(matrix);
        ray.ray.origin.copy(world).y+=30;
        const ground=ray.intersectObjects(banks,false)[0]?.point.y;
        assert.ok(Number.isFinite(ground),`missing ground at ${from} m, slot ${i}`);
        assert.ok(world.y<=ground+.015,`root floats at ${from} m, slot ${i}`);
        checked++;
      }
    }finally{chunk.dispose();}
  }
  assert.equal(checked,336);
});

test('the prewarmed race keeps one shared broadleaf mesh when using Low at the courtyard',()=>{
  const scene=new Scene(), race=createMonsoonRuinsRaceScene(scene);
  try {
    race.update(5200,0,true,'low');
    const visible=race.group.children.filter(group=>group.visible)
      .map(group=>group.getObjectByName('monsoon-wind-swaying-fern'))
      .filter(fern=>fern?.visible);
    assert.ok(visible.length>=4,'Low racing preserves the existing visible undergrowth');
    assert.ok(visible.every(mesh=>mesh.geometry.type==='BufferGeometry'),'Low must not bring back cone placeholders');
    assert.equal(new Set(visible.map(mesh=>mesh.geometry)).size,1,'share one buffer instead of per-chunk cones');
  } finally { race.dispose(); }
});

test('the left forest approach to the falls has rooted understory clumps using the existing fern batch',()=>{
  const chunk=createMonsoonRuinsChunk({from:6000,to:6240,quality:'high'});
  const low=createMonsoonRuinsChunk({from:6000,to:6240,quality:'low'});
  const batch=chunk.group.getObjectByName('monsoon-wind-swaying-fern');
  const objects=[];
  chunk.group.traverse(o=>{if(o.name===batch.name)objects.push(o);});
  assert.equal(objects.length,1);
  assert.equal(batch.count,12);
  assert.equal(batch.geometry.index.count/3,10);
  const matrix=new Matrix4(), p=new Vector3(), scale=new Vector3(), seed=n=>{
    const hash=Math.sin(n*127.1+78.233)*43758.5453;
    return hash-Math.floor(hash);
  };
  const seen=[];
  try{
    chunk.update(0,true,'high');
    for(let i=0;i<batch.count;i++){
      batch.getMatrixAt(i,matrix);
      p.setFromMatrixPosition(matrix);scale.setFromMatrixScale(matrix);
      const station=6000+240*seed(i*8+6000), side=i%2?1:-1;
      const f=sampleMonsoonRoute('ground',station);
      const lateral=(p.x-f.point[0])*f.right[0]+(p.z-f.point[2])*f.right[2];
      assert.ok(Math.abs(p.y-(monsoonTerrainHeight(station,lateral)-.145))<.015);
      if(side<0&&station>=6080){
        assert.ok(lateral<-19.5&&lateral>-23);
        assert.ok(scale.x>1.4&&scale.y>1.5,'left gorge understory must read as a scaled leafy clump');
        assert.ok(Math.abs(lateral)-1.95*scale.x>15.5);
        seen.push([i,matrix.toArray()]);
      }else{
        assert.ok(Math.abs(lateral-23*side)<.002);
        assert.ok(Math.abs(scale.x-1)<.00001);
      }
    }
    assert.ok(seen.length>=3);
    chunk.update(4,false,'high');
    for(const [i,clump] of seen){batch.getMatrixAt(i,matrix);assert.notDeepEqual(matrix.toArray(),clump);}
    chunk.update(9,true,'high');
    for(const [i,clump] of seen){batch.getMatrixAt(i,matrix);assert.deepEqual(matrix.toArray(),clump);}
    chunk.update(9,true,'low');
    for(const [i] of seen){batch.getMatrixAt(i,matrix);assert.ok(Math.abs(new Vector3().setFromMatrixScale(matrix).x-1)<.00001);}
    assert.equal(low.group.getObjectByName(batch.name),undefined);
  }finally{chunk.dispose();low.dispose();}
});
