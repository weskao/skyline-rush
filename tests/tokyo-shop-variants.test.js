import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Box3, Matrix4, Object3D, Vector3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { tokyoLayout } from '../src/tokyo-clearance.ts';
import { createTokyoPlacer } from '../src/tokyo-placement.ts';
import { createTokyoShops } from '../src/tokyo-shops.ts';
import { tokyoStreetLifePlan } from '../src/tokyo-yatai-plan.ts';
import { createClashIndex, footprintBoxes, placedSlabs } from '../src/tokyo-clash.ts';
import { tokyoStreetInfraPlan, tokyoInfraSlabs } from '../src/tokyo-street-infra-plan.ts';

const layout = tokyoLayout();
const { scene } = await parseGlb(readFileSync(new URL('../public/models/tokyo-shops/tokyo-shops.glb', import.meta.url)));
const kinds = ['konbini', 'pharmacy', 'kissaten', 'greengrocer', 'bookshop', 'bakery'];
const detail = kind => 'shop_detail_' + kind;
scene.updateMatrixWorld(true);
const meshes = (shops, kind, medium = false) => shops.root.children.filter(mesh => mesh.name === detail(kind) + (medium ? '_lod1' : ''));

test('every shop LOD streams its Blender geometry from the production GLB', () => {
  const shops = createTokyoShops(layout, createTokyoPlacer());
  shops.attach(scene);
  for (const kind of kinds) for (const medium of [false, true]) {
    const name = detail(kind) + (medium ? '_lod1' : '');
    const node = scene.getObjectByName(name);
    assert.ok(node, name + ' must exist in the delivered model');
    const parts = meshes(shops, kind, medium);
    assert.equal(parts.length, 2);
    for (const part of parts) {
      assert.ok(node.getObjectByProperty('geometry', part.geometry), name + ' must share the model cache geometry');
    }
  }
  shops.detach();
});

test('both shopping districts mix detailed shops with preserved existing storefronts on Medium and High', () => {
  const shops = createTokyoShops(layout, createTokyoPlacer());
  shops.attach(scene);
  for (const [from, to, expected] of [[540, 880, ['kissaten', 'konbini', 'greengrocer']], [4620, 5300, kinds]]) {
    for (const tier of ['medium', 'high', 'ultra']) {
      shops.stream(from, to, tier);
      for (const kind of expected) {
        assert.ok(meshes(shops, kind, tier === 'medium').some(mesh => mesh.visible && mesh.count > 0), kind + ' missing from ' + tier + ' at ' + from);
      }
      const drawn = shops.root.children.filter(mesh => mesh.visible);
      assert.ok(drawn.some(mesh => mesh.name.startsWith('shop_izakaya')));
      assert.ok(drawn.some(mesh => mesh.name.startsWith('shop_ramen')));
      const planned = shops.plan.filter(p => p.at >= from && p.at <= to && (tier !== 'medium' || !p.highOnly));
      assert.equal(drawn.reduce((sum, mesh) => sum + mesh.count, 0), 2 * planned.length);
    }
  }
  shops.stream(540, 5300, 'low');
  assert.ok(shops.root.children.every(mesh => !mesh.visible));
  shops.detach();
});

test('individual shop models use two merged color batches per LOD, distinct silhouettes and bounded geometry', () => {
  const shops = createTokyoShops(layout, createTokyoPlacer());
  shops.attach(scene);
  const signatures = new Set();
  for (const kind of kinds) {
    const counts = [];
    for (const medium of [false, true]) {
      const parts = meshes(shops, kind, medium);
      assert.equal(parts.length, 2, kind);
      assert.deepEqual(parts.map(mesh => mesh.material.name).sort(), ['Shop glow', 'Street structure']);
      const name = detail(kind) + (medium ? '_lod1' : '');
      const bounds = new Box3().setFromObject(scene.getObjectByName(name), true);
      let triangles = 0;
      for (const mesh of parts) {
        const g = mesh.geometry;
        for (const attr of ['position', 'normal', 'color']) assert.ok(g.hasAttribute(attr));
        triangles += (g.index?.count ?? g.attributes.position.count) / 3;
      }
      assert.ok(bounds.min.y >= -.001 && bounds.min.y <= .05, kind + ' grounded');
      assert.ok(bounds.min.x >= -4.2 && bounds.max.x <= 4.2 && bounds.min.z >= -2.9 && bounds.max.z <= 3.6, kind + ' fits original plot');
      assert.ok(bounds.max.y >= 5 && bounds.max.y <= 8.5, kind + ' realistic low-rise skyline');
      assert.ok(triangles <= (medium ? 1000 : 2600), kind + ' triangle budget: ' + triangles);
      counts.push(triangles);
      if (!medium) signatures.add(bounds.getSize(new Vector3()).toArray().map(x => x.toFixed(2)).join(','));
    }
    assert.ok(counts[1] < counts[0], kind + ' Medium is simplified');
  }
  assert.equal(signatures.size, 6);
  const borrowed = meshes(shops, 'bakery')[0].geometry;
  let disposed = 0;
  borrowed.addEventListener('dispose', () => disposed++);
  shops.detach();
  shops.detach();
  assert.equal(disposed, 0);
});

test('new shops occupy original safe plots without duplicate legacy accessory sockets', () => {
  const shops = createTokyoShops(layout, createTokyoPlacer());
  const fittings = tokyoStreetLifePlan(shops.plan);
  shops.attach(scene);
  const place = createTokyoPlacer();
  const matrix = new Matrix4();
  const expected = new Matrix4();
  const original = shops.plan.map(plot => {
    const dummy = new Object3D();
    place(dummy, plot);
    return { matrix: dummy.matrix, plot };
  });
  const index = createClashIndex();
  for (const item of layout) index.add(placedSlabs(item, footprintBoxes(item.piece)), item);
  for (const item of tokyoStreetInfraPlan()) index.add(tokyoInfraSlabs(item), item);
  for (const [tier, expectedCount] of [['high', 23], ['medium', 14]]) {
    shops.stream(540, 5300, tier);
    let count = 0;
    for (const kind of kinds) {
      const mesh = meshes(shops, kind, tier === 'medium')[0];
      assert.ok(mesh, kind + ' geometry exists');
      assert.ok(mesh.count > 0, kind + ' represented on ' + tier);
      const node = scene.getObjectByName(mesh.name);
      const bounds = new Box3().setFromObject(node, true);
      const source = node.getObjectByProperty('geometry', mesh.geometry);
      assert.ok(source, kind + ' source mesh exists');
      const localBox = [bounds.min.x, .6, bounds.min.z, bounds.max.x, bounds.max.y, bounds.max.z];
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        const plot = original.find(({ matrix: plotMatrix }) => {
          expected.multiplyMatrices(plotMatrix, source.matrixWorld);
          return expected.elements.every((n, j) => Math.abs(n - matrix.elements[j]) < .001);
        })?.plot;
        assert.ok(plot, 'new model must stand on original plot');
        assert.ok(Math.abs(plot.lateral) - 3.6 > 17.68, 'pavement clearance');
        assert.ok(!fittings.some(f => f.shop === plot), 'avoid duplicated or floating old shop fixtures');
        const slabs = placedSlabs(plot, [localBox]);
        assert.equal(index.clash(slabs, owner => owner === plot.replaces), undefined, kind + ' at ' + plot.at + ' clashes with adjacent infrastructure');
        count++;
      }
    }
    assert.equal(count, expectedCount);
  }
  assert.equal(shops.plan.length, 62);
  shops.detach();
});
