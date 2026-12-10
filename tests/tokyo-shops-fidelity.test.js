import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Box3, Raycaster, Vector3 } from 'three';
import { glbJson, parseGlb } from '../scripts/assets/check-glb.mjs';
import { TOKYO_SHOP_PIECES, TOKYO_SHOPS_MODEL } from '../src/tokyo-shops-manifest.ts';

const path = process.env.TOKYO_SHOPS_GLB ?? new URL('../public/models/tokyo-shops/tokyo-shops.glb', import.meta.url);
const bytes = readFileSync(path);
const { scene } = await parseGlb(bytes);
scene.updateMatrixWorld(true);

function sightline(root, from, to) {
  const origin = new Vector3(...from);
  const direction = new Vector3(...to).sub(origin).normalize();
  return new Raycaster(origin, direction).intersectObject(root, true)[0]?.point;
}

test('the ramen storefront has a street-facing split noren above a recessed entrance', () => {
  for (const name of ['shop_ramen', 'shop_ramen_lod1']) {
    const storefront = scene.getObjectByName(name);
    const cloth = sightline(storefront, [-.35, 2.10, 6], [-.35, 2.10, 0]);
    assert.ok(cloth && cloth.z > 2.85, `${name} missing the projecting noren`);
    const entry = sightline(storefront, [-.48, 1.42, 6], [-.48, 1.42, 0]);
    assert.ok(entry && entry.z < 1.9, `${name} entrance stops at ${entry?.toArray()}`);
  }
});

test('TOK-IZAKAYA-01 has a recessed room visible through the entry and lattice', () => {
  for (const name of ['shop_izakaya', 'shop_izakaya_lod1']) {
    const storefront = scene.getObjectByName(name);
    for (const from of [[-1.85, 1.45, 6], [-4.3, 1.45, 6], [.65, 1.45, 6]]) {
      const hit = sightline(storefront, from, [-1.85, 1.45, 2.67]);
      assert.ok(hit && hit.z < 1.7, `${name} sightline from ${from} stops at ${hit?.toArray()}`);
    }
    const lattice = sightline(storefront, [1.42, 1.64, 6], [1.42, 1.64, 2.67]);
    assert.ok(lattice && lattice.z < 1.7, `${name} lattice gap is filled at ${lattice?.toArray()}`);
    const counter = sightline(storefront, [-1.85, .79, 6], [-1.85, .79, 2.67]);
    assert.ok(counter && counter.z > .55 && counter.z < 1.7, `${name} counter face at ${counter?.toArray()}`);
  }
});

test('izakaya awning has broad rolls and valleys along its tile courses', () => {
  const storefront = scene.getObjectByName('shop_izakaya');
  const heights = Array.from({ length: 120 }, (_, i) => {
    const x = -3.9 + i * .065;
    return sightline(storefront, [x, 4, 3.36], [x, 2, 3.36])?.y;
  }).filter(Number.isFinite);
  const valley = Math.min(...heights);
  const rolls = heights.filter(height => height >= valley + .065).length;
  assert.ok(heights.length >= 115 && rolls >= 28, `awning has ${rolls} raised samples out of ${heights.length}`);
});

test('izakaya keeps its grounded envelope, two draw batches and attribute budgets', () => {
  const json = glbJson(bytes);
  assert.ok(bytes.length <= TOKYO_SHOPS_MODEL.budgets.bytes, `${bytes.length} bytes`);
  assert.equal(json.images?.length ?? 0, 0);
  assert.ok(json.extensionsRequired.includes('EXT_meshopt_compression'));
  const legacyNodes = scene.children.filter(root => TOKYO_SHOP_PIECES.includes(root.name.replace(/_lod1$/, '')));
  assert.equal(legacyNodes.length, 14);
  let kitTriangles = 0;
  for (const root of legacyNodes) {
    let triangles = 0;
    const materials = [];
    root.traverse(mesh => {
      if (!mesh.isMesh) return;
      const geometry = mesh.geometry;
      for (const name of ['normal', 'uv', 'color']) {
        assert.equal(geometry.attributes[name].count, geometry.attributes.position.count, root.name);
      }
      materials.push(mesh.material.name);
      triangles += geometry.index.count / 3;
    });
    assert.deepEqual(materials.sort(), ['Shop glow', 'Street structure']);
    assert.ok(triangles <= (root.name.endsWith('_lod1') ? 148 : 520), `${root.name} has ${triangles} triangles`);
    kitTriangles += triangles;
    if (!root.name.startsWith('shop_izakaya')) continue;
    const medium = root.name.endsWith('_lod1');
    const bounds = new Box3().setFromObject(root, true);
    const width = medium ? 4.12 : 4.14;
    const expected = [-width, 0, -2.83, width, medium ? 6.65 : 6.71, 3.56];
    const actual = [...bounds.min, ...bounds.max];
    assert.deepEqual(root.position.toArray(), [0, 0, 0]);
    assert.ok(actual.every((value, i) => Math.abs(value - expected[i]) < .003),
      `${root.name} bounds ${actual}, expected ${expected}`);
  }
  assert.ok(kitTriangles <= 4_008, `${kitTriangles} kit triangles`);
});

const baseline = process.env.TOKYO_SHOPS_BASELINE;
if (baseline) {
  test('all seven legacy shop pieces match their baseline geometry at both LODs', async () => {
    const { scene: original } = await parseGlb(readFileSync(baseline));
    original.updateMatrixWorld(true);
    const pieces = root => {
      const result = new Map();
      root.traverse(mesh => {
        if (!mesh.isMesh) return;
        const { geometry } = mesh;
        result.set(mesh.material.name, {
          matrix: mesh.matrixWorld.elements,
          positions: geometry.attributes.position.array,
          normals: geometry.attributes.normal.array,
          uv: geometry.attributes.uv.array,
          colors: geometry.attributes.color.array,
          indices: geometry.index.array,
        });
      });
      return result;
    };
    for (const shop of original.children.filter(root => TOKYO_SHOP_PIECES.includes(root.name.replace(/_lod1$/, '')))) {
      assert.deepEqual(pieces(scene.getObjectByName(shop.name)), pieces(shop), shop.name);
    }
  });
}

test('street furniture distinguishes the convenience store, pharmacy and coffeehouse in both LODs', () => {
  for (const suffix of ['', '_lod1']) {
    for (const [kind, x, y, near] of [
      ['konbini', 2.69, .73, 3.0],
      ['pharmacy', -2.52, 1.64, 2.83],
      ['kissaten', .40, .70, 2.70],
    ]) {
      const storefront = scene.getObjectByName('shop_detail_' + kind + suffix);
      const hit = sightline(storefront, [x, y, 6], [x, y, 0]);
      assert.ok(hit && hit.z > near, `${storefront.name}: facade feature at ${hit?.toArray()}`);
      const entry = sightline(storefront, [.71, 1.67, 6], [.71, 1.67, 0]);
      assert.ok(entry && entry.z < 2.38, `${storefront.name}: blocked view into the shop`);
    }
  }
});

test('traditional shop LODs retain the fruit stand, exterior book rack and upper stair canopy', () => {
  for (const suffix of ['', '_lod1']) {
    for (const [kind, x, y] of [['greengrocer', 1.10, .76], ['bookshop', 1.95, .63]]) {
      const storefront = scene.getObjectByName('shop_detail_' + kind + suffix);
      const hit = sightline(storefront, [x, y, 6], [x, y, 0]);
      assert.ok(hit && hit.z > 2.96, `${storefront.name}: street display at ${hit?.toArray()}`);
    }
    const bakery = scene.getObjectByName('shop_detail_bakery' + suffix);
    const canopy = sightline(bakery, [6, 8.06, 2.39], [0, 8.06, 2.39]);
    assert.ok(canopy && canopy.x > 3.80, `${bakery.name}: upper stair cover at ${canopy?.toArray()}`);
  }
});

// --- bookshop, bakery reference pass ---
const { frontHit, glowVertices, signExtent, topHeights } = await import('./fixtures/shop-glb-probe.mjs');
const eachLod = (kind, check) => { for (const suffix of ['', '_lod1']) check(scene.getObjectByName('shop_detail_' + kind + suffix)); };

test('bookshop: a level flat roof behind a parapet replaces the pitched roof', () => eachLod('bookshop', shop => {
  const deck = topHeights(shop, [-2, -1, 0, 1, 2].flatMap(x => [-1.2, -.4, .4, 1.2].map(z => [x, z])));
  const parapet = topHeights(shop, [-2.87, 2.87].flatMap(x => [-1, 0, 1].map(z => [x, z])));
  const [low, high] = [Math.min(...deck), Math.max(...deck)];
  assert.ok(deck.every(Number.isFinite) && high - low <= .05, `${shop.name}: roof deck spread ${low}..${high}`);
  assert.ok(parapet.every(y => y > high + .1) && Math.max(...parapet) - low <= .4,
    `${shop.name}: parapet ${parapet} over deck ${low}`);
}));

test('bookshop: 古本 fills the rusty corrugated awning', () => eachLod('bookshop', shop => {
  const sign = signExtent(shop, { x0: -1.6, x1: 1.6, y0: 2.2, y1: 3.7, board: '8e4a37', ink: 'f2e3c4', depth: [2.3, 3.4] });
  assert.ok(sign.ink >= .5 && sign.ink / sign.board >= .7, `${shop.name}: 古本 ${sign.ink} on ${sign.board}`);
}));

test('bookshop: a bulb hangs inside the door', () => eachLod('bookshop', shop => {
  assert.ok(glowVertices(shop, [-.3, 1.95, 1.6], [.3, 2.3, 2.1]).length > 0, `${shop.name}: no bulb inside the door`);
}));

test('bakery: lit windows on four distinct storeys', () => eachLod('bakery', shop => {
  const xs = Array.from({ length: 40 }, (_, i) => -1.9 + i * .1);
  const glowAt = y => xs.some(x => frontHit(shop, x, y)?.glow);
  for (const band of [[1, 2], [3.32, 3.82], [4.77, 5.27], [6.22, 6.72]]) {
    const ys = Array.from({ length: 11 }, (_, i) => band[0] + i * (band[1] - band[0]) / 10);
    assert.ok(ys.some(glowAt), `${shop.name}: no lit window in storey ${band}`);
  }
  for (const slab of [4.55, 6.0]) assert.ok(!glowAt(slab), `${shop.name}: windows run through the floor at ${slab}`);
}));

test('bakery: the front-left street corner is rounded', () => eachLod('bakery', shop => {
  for (const y of [4.0, 5.4, 6.9]) {
    const z = [.03, .15, .3, .45, .6, .75].map(d => frontHit(shop, -2.675 + d, y)?.point.z);
    assert.ok(z.every(Number.isFinite) && z.every((v, i) => !i || v >= z[i - 1] - .005) &&
      z[0] <= z.at(-1) - .25 && new Set(z.map(v => v.toFixed(2))).size >= 4, `${shop.name}: corner at ${y} is ${z}`);
  }
}));

test('bakery: rooftop railing all round and an antenna, within 8.5 m', () => eachLod('bakery', shop => {
  const bounds = new Box3().setFromObject(shop, true);
  assert.ok(bounds.max.y <= 8.5 && bounds.max.y >= 8.35, `${shop.name}: top ${bounds.max.y}`);
  const [roof] = topHeights(shop, [[0, 0]]);
  const rails = topHeights(shop, [[0, 2.25], [0, -2.4], [-2.6, 0]]);
  assert.ok(rails.every(y => y > roof + .5), `${shop.name}: railing ${rails} over roof ${roof}`);
}));

test('bakery: パン fills the red awning', () => eachLod('bakery', shop => {
  const sign = signExtent(shop, { x0: -1.6, x1: 1.6, y0: 2.2, y1: 3.3, board: '79423b', ink: 'fbeedd', depth: [2.3, 3.4] });
  assert.ok(sign.ink >= .5 && sign.ink / sign.board >= .7, `${shop.name}: パン ${sign.ink} on ${sign.board}`);
}));

test('bakery: a lantern lights each exterior stair landing', () => eachLod('bakery', shop => {
  for (const [y, z] of [[[4, 4.75], [-2.6, -2.2]], [[6.9, 7.6], [1.74, 2.14]]]) {
    assert.ok(glowVertices(shop, [2.75, y[0], z[0]], [3.0, y[1], z[1]]).length > 0, `${shop.name}: no lamp at landing ${y}`);
  }
}));
