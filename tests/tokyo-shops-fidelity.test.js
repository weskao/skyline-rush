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

// --- konbini and pharmacy reference pass ---
const kpProbe = await import('./fixtures/shop-glb-probe.mjs');
const kpShop = (kind, medium) => scene.getObjectByName('shop_detail_' + kind + (medium ? '_lod1' : ''));
const kpLuminance = ([r, g, b]) => .2126 * r + .7152 * g + .0722 * b;

/** Wall hits whose colour is the panel or the seam colour; `side` 0 looks from the street, ±1 from ±x. */
function kpWall(root, side, us, heights, panel, seam) {
  const colours = { panel: kpProbe.linear(panel), seam: kpProbe.linear(seam) };
  const found = { panel: [], seam: [] };
  for (const u of us) {
    for (const y of heights) {
      const from = side ? [side * 6, y, u] : [u, y, 6];
      const hit = new Raycaster(new Vector3(...from), new Vector3(...(side ? [-side, 0, 0] : [0, 0, -1])))
        .intersectObject(root, true)[0];
      if (!hit) continue;
      const colour = hit.object.geometry.attributes.color;
      const rgb = [colour.getX(hit.face.a), colour.getY(hit.face.a), colour.getZ(hit.face.a)];
      for (const key of ['panel', 'seam']) {
        if (kpProbe.near(rgb, colours[key], .01)) found[key].push(side ? hit.point.x : hit.point.z);
      }
    }
  }
  return found;
}
const kpRange = (from, to, step) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

function kpFlushCladding(kind, panel, seam, plane, front, sides) {
  for (const medium of [false, true]) {
    const root = kpShop(kind, medium);
    for (const [side, us, heights, at] of [
      [0, kpRange(...front.x, .02), kpRange(...front.y, .02), 2.36],
      [1, kpRange(...sides.z, .03), kpRange(...sides.y, .03), plane],
      [-1, kpRange(...sides.z, .03), kpRange(...sides.y, .03), -plane],
    ]) {
      const found = kpWall(root, side, us, heights, panel, seam);
      const label = `${root.name} side ${side}: ${found.panel.length} panel, ${found.seam.length} seam hits`;
      assert.ok(found.panel.length > 20 && found.seam.length > 3, label);
      const all = [...found.panel, ...found.seam];
      assert.ok(all.every(value => Math.abs(value - at) < .002), `${label}, not flush at ${at}: ${Math.min(...all)}..${Math.max(...all)}`);
    }
  }
}

test('konbini lightbox: blue コンビニ fills the white face between flush blue stripes, in both LODs', () => {
  for (const medium of [false, true]) {
    const root = kpShop('konbini', medium);
    const sign = kpProbe.signExtent(root, { x0: -2.6, x1: 2.6, y0: 2.3, y1: 3.6, board: 'f4f8fc', ink: '1240c8', depth: [2.55, 2.68] });
    assert.ok(sign.ink >= .42 && sign.ink / sign.board >= .7 && sign.litShare >= .5, `${root.name} ${JSON.stringify(sign)}`);
    const face = kpProbe.frontHit(root, 0, (sign.boardLow + sign.boardHigh) / 2 + .3);
    for (const y of [sign.boardLow - .04, sign.boardHigh + .03]) {
      const stripe = kpProbe.frontHit(root, -2.5, y);
      assert.ok(stripe?.glow && kpProbe.near(stripe.colour, kpProbe.linear('1b57aa')), `${root.name} stripe at ${y}`);
      assert.ok(Math.abs(stripe.point.z - face.point.z) < .002, `${root.name} stripe floats at ${stripe.point.z} over ${face.point.z}`);
    }
  }
});

test('pharmacy sign: a tall lit board with a flush blue cross and 薬局, and a full 薬 panel by the door', () => {
  for (const medium of [false, true]) {
    const root = kpShop('pharmacy', medium);
    const sign = kpProbe.signExtent(root, { x0: -2.9, x1: 2.9, y0: 2.9, y1: 4.5, board: 'f6f7fb', ink: '1238b0', depth: [2.65, 2.78] });
    assert.ok(sign.board >= .95 && sign.ink >= .6 && sign.ink / sign.board >= .7 && sign.litShare >= .5,
      `${root.name} ${JSON.stringify(sign)}`);
    const face = kpProbe.frontHit(root, 1.5, sign.boardHigh - .05);
    const cross = kpProbe.frontHit(root, -1.77, (sign.boardLow + sign.boardHigh) / 2);
    assert.ok(cross?.glow && kpProbe.near(cross.colour, kpProbe.linear('214e91')), `${root.name} cross`);
    assert.ok(Math.abs(cross.point.z - face.point.z) < .002, `${root.name} cross floats at ${cross.point.z}`);
    const panel = kpProbe.signExtent(root, { x0: -2.75, x1: -2.29, y0: 1.2, y1: 2.1, board: '25548a', ink: 'f4e8c5', depth: [2.8, 2.95] });
    assert.ok(panel.ink / panel.board >= .7, `${root.name} 薬 panel ${JSON.stringify(panel)}`);
  }
});

test('pharmacy has two gooseneck lamps lit underneath above the upper window', () => {
  for (const medium of [false, true]) {
    const root = kpShop('pharmacy', medium);
    for (const x of [-1, 1].map(side => side * 6.55 * .69 / 2 * .6)) {
      const lens = kpProbe.glowVertices(root, [x - .2, 5.76, 2.6], [x + .2, 6.1, 3.0]);
      assert.ok(lens.length >= 4, `${root.name} gooseneck at x ${x.toFixed(2)}: ${lens.length} lit vertices`);
    }
  }
});

test('konbini and pharmacy walls are flush cladding: konbini panels, pharmacy white tile with grey grout', () => {
  kpFlushCladding('konbini', '3d4f61', '5b6b7c', 3.1, { x: [-2.8, 2.0], y: [5.0, 5.7] }, { z: [-2.0, 1.8], y: [1.0, 3.5] });
  kpFlushCladding('pharmacy', 'd9dde3', '8b929c', 3.275, { x: [-3.05, -2.4], y: [4.4, 6.1] }, { z: [-2.0, 1.8], y: [1.0, 3.5] });
});

test('konbini and pharmacy carry a rooftop condenser and a front downpipe in both LODs', () => {
  for (const medium of [false, true]) {
    for (const [kind, roof, condenser, pipe] of [['konbini', 7.58, [.87, -.8], -3.0], ['pharmacy', 6.3, [1.2, -.75], -3.175]]) {
      const root = kpShop(kind, medium);
      const [top] = kpProbe.topHeights(root, [condenser]);
      assert.ok(top > roof + .5, `${root.name} condenser top ${top}`);
      const hit = kpProbe.frontHit(root, pipe, 1.2);
      assert.ok(hit && hit.point.z > 2.42, `${root.name} downpipe at ${hit?.point.z}`);
    }
  }
});

test('konbini keeps three storeys and both modern shops glow brightly inside', () => {
  for (const medium of [false, true]) {
    const konbini = kpShop('konbini', medium);
    for (const y of [4.2, 6.5]) assert.ok(kpProbe.glowVertices(konbini, [-2.4, y - .8, 2.0], [2.1, y + .8, 2.7]).length > 8, `${konbini.name} storey at ${y}`);
    for (const kind of ['konbini', 'pharmacy']) {
      const root = kpShop(kind, medium);
      const wall = kpProbe.frontHit(root, 0, 2.4);
      assert.ok(wall?.glow && kpLuminance(wall.colour) >= .6, `${root.name} back wall ${wall?.colour}`);
      if (kind === 'konbini') assert.ok(wall.colour[2] >= wall.colour[0], `${root.name} back wall is not cool white`);
    }
  }
});
