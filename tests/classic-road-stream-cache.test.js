import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Color, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial } from 'three';
import { roadRibbon } from '../src/geometry.ts';
import { classicRoadRoute } from '../src/classic-road-routes.ts';
import { createClassicRoadRender } from '../src/classic-road-render.ts';
import { RACE_TRACKS } from '../src/race-tracks.ts';

const SEGMENTS = 120;
function makeRoad() {
  const geometry = roadRibbon(SEGMENTS), material = new MeshBasicMaterial();
  const pool = (surface = material) => new InstancedMesh(new BoxGeometry(), surface, SEGMENTS * 3);
  const meshes = { road: new Mesh(geometry, material), laneLines: pool(), curbs: pool(), edgeLines: pool(new MeshBasicMaterial({color:0xffc174})),
    railLights: pool(), tunnelRoofs: pool(new MeshBasicMaterial({transparent:true,opacity:.4,depthWrite:false})), tunnelWalls: pool(), shortcutDeck: pool(), surfaceMarks: pool() };
  const put = (mesh, index, x, y, z, w, h, l, yaw) => {
    const matrix = new Matrix4().makeRotationY(yaw).multiply(new Matrix4().makeScale(w, h, l)).setPosition(x, y, z);
    mesh.setMatrixAt(index, matrix);
  };
  return { meshes, geometry, renderer: createClassicRoadRender(meshes, SEGMENTS, put, 2) };
}

test('the road, lane lines and tunnel boxes retain their GPU buffers within each sector', () => {
  const { meshes, geometry, renderer } = makeRoad(), route = classicRoadRoute('neon');
  const sections = RACE_TRACKS.neon.sections;
  const update = (distance, active = sections) => renderer.update('neon', route, distance, active, false, true);
  const uploads = () => [geometry.attributes.position.version, geometry.attributes.uv.version,
    meshes.laneLines.instanceMatrix.version, meshes.tunnelRoofs.instanceMatrix.version];
  update(610);
  const first = uploads(), x = meshes.road.position.x, z = meshes.road.position.z;
  update(611);
  assert.deepEqual(uploads(), first);
  assert.notDeepEqual([meshes.road.position.x, meshes.road.position.z], [x, z]);
  assert.deepEqual(meshes.road.position.toArray(), meshes.tunnelRoofs.position.toArray());
  update(612);
  assert.ok(uploads().every((version, i) => version === first[i] + 1));
  update(612, []);
  assert.ok(uploads().every((version, i) => version === first[i] + 2));
});

test('curved road mesh edges follow the lane frame, including at 50 km', () => {
  const { meshes, geometry, renderer } = makeRoad();
  const position = geometry.attributes.position;
  for (const id of ['coast', 'neon', 'canyon', 'aurora']) for (const distance of [721, 50251]) {
    const route = classicRoadRoute(id);
    renderer.update(id, route, distance, [], false, true);
    const origin = route.point(distance), tile = Math.floor(distance / 12) * 12;
    for (let row = 0; row <= SEGMENTS; row += 3) {
      for (const side of [-1, 1]) {
        const i = row * 2 + (side + 1) / 2, d = tile + (row - 5) * 12;
        const [x, z] = route.point(d, side * 12);
        assert.ok(Math.abs(position.getX(i) + meshes.road.position.x - (x - origin[0])) < .001, id);
        assert.ok(Math.abs(position.getZ(i) + meshes.road.position.z - (z - origin[1])) < .001, id);
      }
    }
  }
});

test('Canyon gaps cut both the road and its edge cues, while the streamed road is solid', () => {
  const { meshes, geometry, renderer } = makeRoad();
  const route = classicRoadRoute('canyon'), sections = RACE_TRACKS.canyon.sections;
  const { from } = sections.find(s => s.type === 'gap');
  renderer.update('canyon', route, from, sections, false, true);
  const row = 5, index = geometry.index.array;
  assert.deepEqual([...index.slice(row * 6, row * 6 + 6)], Array(6).fill(0));
  const transform = new Matrix4();
  meshes.curbs.getMatrixAt(row * 2, transform);
  assert.ok(transform.elements[13] < -500);
  renderer.update('canyon', route, from, [], false, true);
  assert.ok(index[row * 6] > 0);
  meshes.curbs.getMatrixAt(row * 2, transform);
  assert.ok(transform.elements[13] > 0);
});

test('each broken span starts and ends at the exact playable gap boundary', () => {
  const { meshes, geometry, renderer } = makeRoad();
  const route = classicRoadRoute('canyon'), sections = RACE_TRACKS.canyon.sections;
  for (const { from, to } of sections.filter(s => s.type === 'gap')) {
    renderer.update('canyon', route, from, sections, false, true);
    const pos = geometry.attributes.position, indices = geometry.index.array;
    const originZ = route.point(from)[1];
    const edgeZ = row => (pos.getZ(row * 2) + pos.getZ(row * 2 + 1)) / 2 + meshes.road.position.z + originZ;
    const first = Array.from({ length: SEGMENTS }, (_, row) => row).find(row => indices[row * 6 + 1] === 0);
    let last = first;
    while (indices[(last + 1) * 6 + 1] === 0) last++;
    assert.ok(Math.abs(edgeZ(first) - route.point(from)[1]) < .001, 'takeoff at ' + from);
    assert.ok(Math.abs(edgeZ(last + 1) - route.point(to)[1]) < .001, 'landing at ' + to);
  }
});

test('the rebuilt Canyon ribbon follows the same elevations as its road centreline', () => {
  const { meshes, geometry, renderer } = makeRoad();
  const id = 'canyon', distance = 5676, route = classicRoadRoute(id);
  renderer.update(id, route, distance, RACE_TRACKS.canyon.sections, false, true);
  const origin = route.elevation?.(distance);
  assert.ok(Number.isFinite(origin));
  const pos = geometry.attributes.position, normal = geometry.attributes.normal;
  const d = distance + 60, row = 10;
  assert.ok(Math.abs(pos.getY(row * 2) + meshes.road.position.y - (route.elevation(d) - origin)) < .001);
  assert.ok(Math.abs(normal.getY(row * 2) - 1) > .000001, 'sloped road has a sloped normal');
});

test('the procedural Neon underpass retains original roof and wall dimensions at both mesh densities', () => {
  const { meshes, renderer } = makeRoad(), route = classicRoadRoute('neon');
  const matrix = new Matrix4();
  for (const sparse of [true, false]) {
    renderer.update('neon', route, 800, RACE_TRACKS.neon.sections, sparse, true);
    meshes.tunnelRoofs.getMatrixAt(5, matrix);
    const roof = matrix.elements[13] - matrix.elements[5] / 2;
    assert.ok(Math.abs(roof - 4) < .001, `original roof clearance ${roof}`);
    for (const i of [10, 11]) {
      meshes.tunnelWalls.getMatrixAt(i, matrix);
      assert.ok(Math.abs(matrix.elements[13] - matrix.elements[5] / 2) < .001, 'wall starts at road');
      assert.ok(Math.abs(matrix.elements[13] + matrix.elements[5] / 2 - roof) < .001, 'wall reaches roof');
    }
  }
});

test('an authored open-side gallery keeps the physical roof marker without uploading hidden side proxies',()=>{
  const {meshes,renderer}=makeRoad(), route=classicRoadRoute('aurora');
  meshes.tunnelWalls.visible=false;
  const before=meshes.tunnelWalls.instanceMatrix.array.slice(),version=meshes.tunnelWalls.instanceMatrix.version;
  renderer.update('aurora',route,4200,RACE_TRACKS.aurora.sections,false,true);
  assert.deepEqual(meshes.tunnelWalls.instanceMatrix.array,before);
  assert.equal(meshes.tunnelWalls.instanceMatrix.version,version);
  assert.ok(meshes.tunnelRoofs.instanceMatrix.version>0);
});

test('finite Canyon uses two continuous yellow centre stripes in the existing batch', () => {
  const { meshes, renderer } = makeRoad();
  const route = classicRoadRoute('canyon'), { laneLines } = meshes, paint = new Color();
  const sections = RACE_TRACKS.canyon.sections;
  const originalCount = laneLines.count, geometry = laneLines.geometry, material = laneLines.material;
  const a = new Matrix4(), b = new Matrix4();
  const stamp = (distance, reference = true) => renderer.update('canyon', route, distance, sections, false, true, reference);

  stamp(610);
  assert.equal(laneLines.count, SEGMENTS * 2, 'replace generic three-lane paint without extra instances');
  assert.ok(laneLines.instanceColor);
  const upload = laneLines.instanceColor.version;
  for (const row of [0, 8, 20]) {
    laneLines.getMatrixAt(row * 2, a);
    laneLines.getMatrixAt(row * 2 + 1, b);
    const separation = Math.hypot(a.elements[12] - b.elements[12], a.elements[14] - b.elements[14]);
    assert.ok(separation > .35 && separation < .75, 'two distinct closely paired stripes');
    assert.ok(Math.hypot(...a.elements.slice(8, 11)) > 11, 'solid along the full road row');
    for (const column of [0, 1]) {
      laneLines.getColorAt(row * 2 + column, paint);
      assert.ok(paint.r > paint.g && paint.g > paint.b * 2);
    }
  }
  stamp(611);
  assert.equal(laneLines.instanceColor.version, upload, 'no color upload within a streamed tile');

  const { from } = sections.find(s => s.type === 'gap');
  stamp(from);
  for (const index of [10, 11]) {
    laneLines.getMatrixAt(index, a);
    assert.ok(a.elements[13] < -500, 'no paint crossing the flight gap');
  }
  stamp(from, false);
  assert.equal(laneLines.count, originalCount);
  laneLines.getColorAt(1, paint);
  assert.equal(paint.getHex(), 0xffffff, 'Endless or alternate render cannot inherit Canyon pigments');
  renderer.update('aurora', classicRoadRoute('aurora'), 615, RACE_TRACKS.aurora.sections, false, true);
  assert.equal(laneLines.instanceColor.version, upload + 1);
  assert.equal(laneLines.count, originalCount);
  assert.equal(laneLines.geometry, geometry);
  assert.equal(laneLines.material, material);
});

test('Aurora only parks the old ice overlay when its opaque atlas treatment is active',()=>{
 const {meshes,renderer,geometry}=makeRoad(), route=classicRoadRoute('aurora'), sections=RACE_TRACKS.aurora.sections;
 const surface=meshes.surfaceMarks, matrix=new Matrix4(), distance=1464;
 const stamp=(ice)=>renderer.update('aurora',route,distance,sections,false,true,true,ice);
 const live=()=>Array.from({length:SEGMENTS},(_,i)=>{
  surface.getMatrixAt(i,matrix);
  return matrix.elements[13]>-300 ? Math.hypot(matrix.elements[0],matrix.elements[2]) : 0;
 });
 stamp(false);
 const prior=live(),pos=Array.from(geometry.attributes.position.array),indices=Array.from(geometry.index.array);
 assert.ok(prior.some(x=>x>22));
 assert.ok(prior.some(x=>x>1&&x<1.3));
 stamp(true);
 assert.deepEqual(live(),prior.map(x=>x>22?0:x));
 assert.deepEqual(Array.from(geometry.attributes.position.array),pos);
 assert.deepEqual(Array.from(geometry.index.array),indices);
 stamp(false);
 assert.deepEqual(live(),prior);
});

test('the authored Aurora road keeps reflective white edge paint instead of a luminous cyan curb stripe',()=>{
  const {meshes,renderer,geometry}=makeRoad(), distance=1120;
  const stamp=(id,reference)=>renderer.update(id,classicRoadRoute(id),distance,RACE_TRACKS[id].sections,false,true,true,reference);
  const old=meshes.edgeLines.material.color.getHex();
  stamp('aurora',false);
  const road=geometry.attributes.position.array.slice(), edges=meshes.edgeLines.instanceMatrix.array.slice();
  assert.equal(meshes.railLights.visible,true);
  stamp('aurora',true);
  assert.equal(meshes.railLights.visible,false,'continuous luminous curb band is not in the original boards');
  assert.equal(meshes.edgeLines.visible,true,'the edge remains marked');
  const white=meshes.edgeLines.material.color;
  assert.ok(white.r>.36&&white.b>=white.g&&white.g>=white.r&&white.b-white.r<.20);
  assert.deepEqual(geometry.attributes.position.array,road);
  assert.deepEqual(meshes.edgeLines.instanceMatrix.array,edges);
  for(const [id,reference] of [['aurora',false],['aurora',true],['canyon',false],['neon',false]]){
    stamp(id,reference);
    assert.equal(meshes.railLights.visible,!reference,id);
    if(!reference)assert.equal(meshes.edgeLines.material.color.getHex(),old,id);
  }
});

test('Aurora gallery clearance is subtle on the ground, visible before roof contact, and unchanged elsewhere',()=>{
  const {meshes,renderer}=makeRoad(), roof=meshes.tunnelRoofs, transform=new Matrix4();
  const stamp=(id,authored,altitude)=>renderer.update(id,classicRoadRoute(id),4240,RACE_TRACKS[id].sections,false,true,true,authored,altitude);
  stamp('aurora',false,0);
  const legacy=roof.material.opacity;
  stamp('aurora',true,0);
  const low=roof.material.opacity, matrices=roof.instanceMatrix.array.slice(), version=roof.instanceMatrix.version;
  assert.ok(low<=.14&&low>=.09, 'open-sided reference gallery must not look like it has a full opaque ceiling');
  stamp('aurora',true,1.6);
  assert.ok(roof.material.opacity>low&&roof.material.opacity<legacy,'the clearance fades in instead of snapping');
  stamp('aurora',true,2.8);
  assert.equal(roof.material.opacity,legacy,'full cue is retained just below the flight ceiling');
  assert.deepEqual(roof.instanceMatrix.array,matrices);
  assert.equal(roof.instanceMatrix.version,version,'height changes do not rebuild the mesh');
  roof.getMatrixAt(5,transform);
  const path=classicRoadRoute('aurora'), midpointRise=(path.elevation(4248)-path.elevation(4236))/2;
  assert.ok(Math.abs(transform.elements[13]-transform.elements[5]/2-midpointRise-4)<.001,
    'drawn clearance still follows the original 4 m roof over the pitched road surface');
  for(const id of ['aurora','neon','coast']){
    stamp('aurora',true,0);
    stamp(id,false,0);
    assert.equal(roof.material.opacity,legacy,id);
  }
});

test('Aurora dresses only the middle dashed lane in warm paint without shifting or reallocating any stripes',()=>{
  const {meshes,renderer}=makeRoad(), lanes=meshes.laneLines;
  const route=classicRoadRoute('aurora'), sections=RACE_TRACKS.aurora.sections;
  const paint=new Color();
  const stamp=(distance,reference)=>renderer.update('aurora',route,distance,sections,false,true,true,reference);
  stamp(2880,false);
  const before=lanes.instanceMatrix.array.slice();
  stamp(2880,true);
  assert.equal(lanes.count,SEGMENTS*3);
  assert.deepEqual(lanes.instanceMatrix.array,before);
  for(let i=0;i<lanes.count;i++){
    lanes.getColorAt(i,paint);
    if(i%3===1)assert.ok(paint.r>paint.g&&paint.g>paint.b*1.6,'amber paint follows only the center dash');
    else assert.equal(paint.getHex(),0xffffff,'outer separators stay white');
  }
  const colorVersion=lanes.instanceColor.version;
  stamp(2886,true);
  assert.equal(lanes.instanceColor.version,colorVersion,'moving the camera cannot upload standing lane paint');
  stamp(2886,false);
  for(let i=0;i<lanes.count;i++){
    lanes.getColorAt(i,paint);
    assert.equal(paint.getHex(),0xffffff);
  }
});
