import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Raycaster, Vector3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { roadsterCanopy } from '../src/roadster-fidelity.js';
import { createRoadsterRoofFrame } from '../src/roadster-roof-frame.ts';

function verify(glass, triangleBudget) {
  const paint=new MeshStandardMaterial({color:'#efece5'});
  const parent=glass.parent,source=glass.geometry;
  const frame=createRoadsterRoofFrame(glass,paint);
  assert.ok(frame);
  assert.equal(frame.name,'Roadster painted canopy frame');
  assert.equal(frame.material,paint);
  assert.equal(glass.parent,parent);
  assert.equal(glass.geometry,source);
  const geo=frame.geometry;
  assert.equal(createRoadsterRoofFrame(glass,paint).geometry,geo);
  assert.ok(geo.index.count/3 >= 72 && geo.index.count/3 <= triangleBudget);
  const probe=new Mesh(source,new MeshBasicMaterial({side:DoubleSide}));
  probe.matrixWorld.copy(glass.matrix);
  const r=new Raycaster(), o=new Vector3(), d=new Vector3(0,-1,0);
  const pos=geo.getAttribute('position'),point=new Vector3(),sides=new Set();
  let near=Infinity,far=-Infinity,minWidth=Infinity,maxWidth=0,hits=0;
  for(let i=0;i<pos.count;i++){
    point.fromBufferAttribute(pos,i);sides.add(Math.sign(point.x));
    assert.ok(Math.abs(point.x)>.43,'Leave the roof centre, windshield and rear glass dark');
    r.set(o.set(point.x,3,point.z),d);
    const [hit]=r.intersectObject(probe);
    // Clipping puts some vertices exactly on the silhouette, where a float32 ray may miss.
    if(hit){hits++;assert.ok(Math.abs(point.y-hit.point.y-.00135)<.0002,'vertex sits directly on the original glass facet');}
    near=Math.min(near,point.z);far=Math.max(far,point.z);
    minWidth=Math.min(minWidth,Math.abs(point.x));maxWidth=Math.max(maxWidth,Math.abs(point.x));
  }
  assert.ok(hits>=pos.count*.91);
  // Centres as well as vertices must stay on their actual canopy facet.
  const mid=new Vector3();
  for(let i=0;i<geo.index.count;i+=3){
    mid.set(0,0,0);
    for(let j=0;j<3;j++)mid.addScaledVector(point.fromBufferAttribute(pos,geo.index.getX(i+j)),1/3);
    r.set(o.set(mid.x,3,mid.z),d);
    const [hit]=r.intersectObject(probe);
    assert.ok(hit && Math.abs(mid.y-hit.point.y-.00135)<.0002,
      'the frame may not cross a glass fold or sink between fitted vertices');
  }
  assert.deepEqual([...sides].sort(),[-1,1]);
  assert.ok(far-near>2.90,'rail connects cowl to rear shoulder');
  assert.ok(maxWidth-minWidth>.10,'paint rail visibly sweeps relative to the canopy outline');
}

test('Roadster model-space painted rails preserve procedural cabin glass',()=>{
  const root=new Group(), glass=new Mesh(roadsterCanopy());root.add(glass);root.position.set(5,4,3);
  verify(glass,125);
});

for(const suffix of ['', '-low'])test(`Roadster ${suffix||'standard'} rail follows the decoded GLB canopy`,async()=>{
  const {scene}=await parseGlb(readFileSync(new URL(`../public/models/cars/roadster2/roadster2${suffix}.glb`,import.meta.url)));
  verify(scene.getObjectByName('glass_canopy'),suffix?180:300);
});

test('Blender review exporter fits the same game rail to the provided canopy facets', () => {
  const glass = new Mesh(roadsterCanopy());
  const { index, attributes: { position } } = glass.geometry;
  const input = {
    verts: Array.from({ length: position.count }, (_, i) => [position.getX(i), position.getY(i), position.getZ(i)]),
    faces: Array.from({ length: index.count / 3 }, (_, i) => [index.getX(i * 3), index.getX(i * 3 + 1), index.getX(i * 3 + 2)]),
  };
  const exporter = fileURLToPath(new URL('../assets-src/cars/roadster2/export-door-overlay.mjs', import.meta.url));
  const rail = JSON.parse(execFileSync(process.execPath, [exporter, '--canopy-frame'], { input: JSON.stringify(input) }));
  const standard = createRoadsterRoofFrame(glass, glass.material);
  const fitted = createRoadsterRoofFrame(glass, glass.material, true).geometry;
  assert.notEqual(standard.geometry, fitted);
  assert.ok(fitted.index.count > standard.geometry.index.count, 'Editable rails sample the curved profile');
  const bounds = (geometry) => {
    geometry.computeBoundingBox();
    return [geometry.boundingBox.min.z, geometry.boundingBox.max.z];
  };
  const [glassStart, glassEnd] = bounds(glass.geometry);
  const [railStart, railEnd] = bounds(fitted);
  assert.ok(railStart - glassStart < .005 && glassEnd - railEnd < .005, 'Rails reach both canopy joints');
  assert.deepEqual(rail.faces.flat(), Array.from(fitted.index.array));
  assert.deepEqual(rail.verts.flat(), Array.from(fitted.attributes.position.array, x => +x.toFixed(7)));
});

test('R2 roof rises before mid-cabin and has a crowned glass centre', () => {
  const glass = new Mesh(roadsterCanopy());
  const probe = new Mesh(glass.geometry, new MeshBasicMaterial({side: DoubleSide}));
  const ray = new Raycaster();
  const height = (x, z) => {
    ray.set(new Vector3(x, 3, z), new Vector3(0, -1, 0));
    return ray.intersectObject(probe)[0].point.y;
  };
  assert.ok(height(0, -.25) >= 1.31, 'windscreen rolls into the forward part of the roof');
  assert.ok(height(0, .3) - height(.53, .3) >= .012, 'the roof is curved across the car');
  assert.ok(height(0, .3) - height(.53, .3) < .04, 'crown is subtle');
});
