// Tokyo's 53 roadside blocks (0-3,120 m) draw the Blender kit on Medium and above; Low, Endless and a missing or
// broken GLB keep the procedural facades (tokyo-roadside-facade.ts).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Matrix4, Object3D, Vector3 } from 'three';
import { glbJson, parseGlb } from '../scripts/assets/check-glb.mjs';
import { TOKYO_MODEL } from '../src/model-manifest-tokyo.ts';
import { createTokyoPlacer } from '../src/tokyo-placement.ts';
import { roadsideBox, roadsideSlabs, TOKYO_ROADSIDE, tokyoRoadsideBlocks } from '../src/tokyo-roadside.ts';
import { createTokyoRoadsideKit, isTokyoRoadside, roadsidePose } from '../src/tokyo-roadside-kit.ts';
import { roadsideNode, TOKYO_ROADSIDE_MODEL } from '../src/tokyo-roadside-manifest.ts';
import { createTokyoScenery } from '../src/tokyo-scenery.ts';
import { createTokyoStreets } from '../src/tokyo-streets.ts';
import { layeredFaces } from './helpers/layered-faces.js';

const bytes = readFileSync(new URL(`../public/${TOKYO_ROADSIDE_MODEL.url}`, import.meta.url));
const kit = async () => { const { scene } = await parseGlb(bytes); scene.updateMatrixWorld(true); return scene; };
const meshes = node => { const found = []; node.traverse(mesh => { if (mesh.isMesh) found.push(mesh); }); return found; };
const blocks = tokyoRoadsideBlocks(0, TOKYO_ROADSIDE.until + TOKYO_ROADSIDE.bay);
const triangles = root => meshes(root).reduce((sum, mesh) => sum + mesh.geometry.index.count / 3, 0);

test('the roadside GLB is the pinned build, with a structure and a lit part on every variant and LOD', async () => {
  assert.equal(bytes.length, TOKYO_ROADSIDE_MODEL.glb.bytes);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), TOKYO_ROADSIDE_MODEL.glb.sha256);
  assert.ok(glbJson(bytes).extensionsUsed.includes('EXT_meshopt_compression'));
  const scene = await kit();
  assert.deepEqual(scene.children.map(node => node.name).sort(), [...TOKYO_ROADSIDE_MODEL.nodes].sort());
  for (const name of TOKYO_ROADSIDE_MODEL.nodes) {
    const parts = meshes(scene.getObjectByName(name));
    assert.deepEqual(parts.map(mesh => mesh.material.name).sort(), ['Shop glow', 'Street structure'], name);
    const glow = parts.find(mesh => mesh.material.name === 'Shop glow');
    assert.ok(glow.geometry.hasAttribute('color') && glow.material.emissive.getHex(), `${name}: baked lamp colours`);
  }
  assert.equal(blocks.length, 53);
});

test('every block draws its own silhouette and floor count, inside its clearance box, its street face to the road', async () => {
  const scene = await kit(), local = new Matrix4(), point = new Vector3();
  for (const block of blocks) {
    const pose = roadsidePose(block);
    const holder = new Object3D();
    holder.rotateY(pose.yaw); holder.scale.fromArray(pose.scale); holder.updateMatrix();
    assert.deepEqual([pose.at, pose.lateral], [block.at, block.side * (block.near + block.far) / 2]);
    const [x0, y0, z0, x1, y1, z1] = roadsideBox(block);
    for (const medium of [false, true]) {
      const name = roadsideNode(block.facade, block.floors, medium);
      const node = scene.getObjectByName(name);
      assert.ok(node, name);
      let street = 0, count = 0;
      for (const mesh of meshes(node)) {
        local.multiplyMatrices(holder.matrix, mesh.matrixWorld);
        const position = mesh.geometry.attributes.position;
        for (let i = 0; i < position.count; i++) {
          point.fromBufferAttribute(position, i).applyMatrix4(local);
          // The plinth sinks into the pavement as the procedural facade's does (BASE .2 m).
          assert.ok(point.x >= x0 - 1e-3 && point.x <= x1 + 1e-3 && point.y >= y0 - .2 - 1e-3 && point.y <= y1 + 1e-3
            && point.z >= z0 - 1e-3 && point.z <= z1 + 1e-3, `${name} at ${block.at}/${block.side}: ${point.toArray()}`);
          if (mesh.material.name === 'Shop glow') { street += point.x; count++; }
        }
      }
      // Lateral +x is away from the road on side +1: the lit shopfronts and windows face the street.
      assert.equal(Math.sign(street / count), -block.side, `${name} at ${block.at}: lit face turned away from the road`);
    }
    assert.ok(roadsideSlabs(block).length, 'the clearance the road, rail and flight tests check is unchanged');
  }
});

test('no roadside face is layered over another one, on either LOD', async () => {
  const scene = await kit();
  for (const name of TOKYO_ROADSIDE_MODEL.nodes) {
    const layered = layeredFaces(meshes(scene.getObjectByName(name)));
    assert.deepEqual(layered.slice(0, 8), [], `${name}: ${layered.length} layered face pairs`);
  }
});

test('Medium+ draws the GLB blocks, Medium its light LOD; Low and Endless draw none; a broken GLB stays detached', async () => {
  const scene = await kit(), roadside = createTokyoRoadsideKit(createTokyoPlacer());
  assert.equal(isTokyoRoadside(scene), true);
  assert.equal(isTokyoRoadside(new Object3D()), false);
  const broken = scene.clone();
  broken.getObjectByName('roadside_apt4_medium').removeFromParent();
  assert.throws(() => roadside.attach(broken), /roadside_apt4_medium/);
  assert.equal(roadside.attached, false);
  assert.equal(roadside.root.children.length, 0);

  roadside.attach(scene);
  assert.equal(roadside.attached, true);
  for (const [quality, endless, drawn] of [['high', false, 53], ['ultra', false, 53], ['medium', false, 53],
    ['low', false, 0], ['high', true, 0], ['medium', false, 53]]) {
    roadside.stream(0, TOKYO_ROADSIDE.until + TOKYO_ROADSIDE.bay, quality, endless);
    assert.equal(roadside.kitted, drawn > 0, `${quality} endless=${endless}`);
    const shown = roadside.root.children.filter(mesh => mesh.visible);
    assert.ok(shown.every(mesh => mesh.name.endsWith('_medium') === (quality === 'medium') && mesh.boundingSphere.radius > 0));
    assert.equal(shown.reduce((total, mesh) => total + mesh.count, 0), drawn * 2, `${quality} endless=${endless}`);
  }
  const structure = roadside.root.children.find(mesh => mesh.material.name === 'Street structure' && mesh.visible);
  assert.ok(structure.instanceColor, 'each block keeps its procedural wall tone');
  const lit = roadside.root.children.find(mesh => mesh.material.name === 'Shop glow');
  assert.equal(lit.material.vertexColors, true);
  const night = lit.material.color.r;
  roadside.light(true);
  assert.ok(lit.material.color.r < night);
  roadside.light(false);
  assert.equal(lit.material.color.r, night);
  const disposed = [];
  lit.addEventListener('dispose', () => disposed.push('instance'));
  lit.material.addEventListener('dispose', () => disposed.push('glow'));
  lit.geometry.addEventListener('dispose', () => disposed.push('borrowed geometry'));
  roadside.detach();
  roadside.detach();
  assert.equal(roadside.kitted, false);
  assert.deepEqual(disposed.sort(), ['glow', 'instance']);
});

test('the streets leave the facades to the kit only when it is drawn; Low and the fallback keep them', async () => {
  for (const tier of ['medium', 'high']) {
    const procedural = triangles(createTokyoStreets(240, 360, tier));
    const kitted = triangles(createTokyoStreets(240, 360, `${tier}-kit`));
    assert.ok(kitted < procedural - 200, `${tier}: ${kitted} vs ${procedural}`);
  }
  const scenery = createTokyoScenery();
  scenery.attach((await parseGlb(readFileSync(new URL(`../public/${TOKYO_MODEL.url}`, import.meta.url)))).scene);
  scenery.attach(await kit());
  assert.equal(scenery.roadsideKitted, false, 'nothing is kitted before the first stream');
  scenery.stream(300, 'high');
  assert.equal(scenery.roadsideKitted, true);
  scenery.stream(300, 'high', 0, 0, false, true);
  assert.equal(scenery.roadsideKitted, false, 'Endless keeps the procedural facades');
  scenery.stream(300, 'low');
  assert.equal(scenery.roadsideKitted, false);
  scenery.detach();
  assert.equal(scenery.roadsideKitted, false);
});
