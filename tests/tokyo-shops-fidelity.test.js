import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Box3, Raycaster, Vector3 } from 'three';
import { glbJson, parseGlb } from '../scripts/assets/check-glb.mjs';
import { TOKYO_SHOP_PIECES, TOKYO_SHOPS_MODEL } from '../src/tokyo-shops-manifest.ts';
import { frontHit, glowVertices, linear, near, signExtent, topHeights } from './fixtures/shop-glb-probe.mjs';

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
// --- kissaten, greengrocer reference pass ---
// Reference sheets: shopping-street-variation/shopfront-details/{kissaten,greengrocer}-detail.webp.
const FACADE_Z = 2.36; // Blender FACADE -2.36 in glTF

/** Street-facing hits of `root` on the facade plane inside x/y ranges: [{ x, y, z, colour, glow }]. */
function facadeHits(root, xs, ys, step = .02, band = .03) {
  const hits = [];
  for (const [x0, x1] of xs) for (const [y0, y1] of ys) {
    for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) {
      const hit = frontHit(root, x, y);
      if (hit && Math.abs(hit.point.z - FACADE_Z) < band) hits.push({ x, y, z: hit.point.z, colour: hit.colour, glow: hit.glow });
    }
  }
  return hits;
}
const colourKey = colour => colour.map(c => c.toFixed(3)).join(',');
const luminance = ([r, g, b]) => .2126 * r + .7152 * g + .0722 * b;

/** Vertices of street-facing facade-plane triangles that lie inside another such triangle's edge. */
function tJunctions(root, inRegion) {
  const triangles = [];
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  root.traverse(mesh => {
    if (!mesh.isMesh) return;
    const position = mesh.geometry.attributes.position, index = mesh.geometry.index.array;
    for (let i = 0; i < index.length; i += 3) {
      const corners = [a, b, c].map((v, k) => v.fromBufferAttribute(position, index[i + k]).applyMatrix4(mesh.matrixWorld).clone());
      if (corners.some(v => Math.abs(v.z - FACADE_Z) > .001)) continue;
      const normal = corners[1].clone().sub(corners[0]).cross(corners[2].clone().sub(corners[0]));
      if (normal.z > 0) triangles.push(corners);
    }
  });
  const vertices = triangles.flat().filter(v => inRegion(v.x, v.y));
  const found = [];
  for (const v of vertices) for (const tri of triangles) for (let k = 0; k < 3; k++) {
    const p = tri[k], q = tri[(k + 1) % 3];
    const edge = q.clone().sub(p), length = edge.length();
    if (length < 1e-6) continue;
    const t = v.clone().sub(p).dot(edge) / (length * length);
    if (t * length < .002 || (1 - t) * length < .002) continue;
    if (p.clone().addScaledVector(edge, t).distanceTo(v) < 3e-4) found.push(v.toArray());
  }
  return found;
}

for (const suffix of ['', '_lod1']) {
  const medium = suffix === '_lod1';

  test(`kissaten${suffix}: a dark 珈琲 board, its glowing lettering filling it`, () => {
    const root = scene.getObjectByName('shop_detail_kissaten' + suffix);
    const sign = signExtent(root, { x0: -2.2, x1: 2.2, y0: 2.3, y1: 3.7, board: '392b24', ink: 'f2c98a', depth: [2.55, 2.7] });
    assert.ok(sign.board >= .75 && sign.board <= .95, `board is ${sign.board.toFixed(2)} m tall`);
    assert.ok(sign.ink >= .5 && sign.ink / sign.board >= .7, `ink ${sign.ink.toFixed(2)} m of board ${sign.board.toFixed(2)} m`);
    let ink = 0, lit = 0;
    for (let y = 2.6; y <= 3.4; y += .03) for (let x = -1.2; x <= 1.2; x += .03) {
      const hit = frontHit(root, x, y);
      if (!hit || !near(hit.colour, linear('f2c98a'))) continue;
      ink++;
      if (hit.glow) lit++;
    }
    assert.ok(ink > 40 && lit === ink, `${lit} of ${ink} lettering hits glow`);
  });

  test(`kissaten${suffix}: two gooseneck lamps over the sign${medium ? '' : ' and a wall lantern beside the door'}`, () => {
    const root = scene.getObjectByName('shop_detail_kissaten' + suffix);
    for (const x of [-1.2, 1.2]) {
      const lamp = glowVertices(root, [x - .3, 3.4, 2.7], [x + .3, 3.8, 3.0]);
      assert.ok(lamp.length > 0, `no lamp lens over the sign at x ${x}`);
    }
    const lantern = glowVertices(root, [-2.9, 1.5, 2.4], [-2.4, 2.3, 2.75]);
    assert.ok(lantern.length > 0, 'no wall lantern beside the door');
  });

  test(`kissaten${suffix}: a taller brick storey over the sign keeps the pitched tile roof`, () => {
    const root = scene.getObjectByName('shop_detail_kissaten' + suffix);
    const [ridge, front, back] = topHeights(root, [[0, -.06], [0, 2.3], [0, -2.4]]);
    assert.ok(ridge >= 6.9 && ridge <= 8.5, `ridge at ${ridge}`);
    assert.ok(ridge - front > .5 && ridge - back > .5, `roof pitch ${front} / ${ridge} / ${back}`);
  });

  test(`kissaten${suffix}: staggered red-brown brick over a light tiled ground floor, all flush`, () => {
    const root = scene.getObjectByName('shop_detail_kissaten' + suffix);
    const brick = facadeHits(root, [[-2.75, 2.75]], [[3.5, 6.2]]);
    assert.ok(brick.length > 2000, `${brick.length} brick hits`);
    assert.ok(brick.every(hit => Math.abs(hit.z - FACADE_Z) < .002), 'brick detail floats off the wall plane');
    const shades = new Set(brick.map(hit => colourKey(hit.colour)));
    assert.ok(shades.size >= (medium ? 3 : 4), `${shades.size} brick colours`);
    const reddish = brick.filter(({ colour: [r, g, b] }) => r > g * 1.4 && r > b * 1.4).length;
    assert.ok(reddish / brick.length > .6, `${reddish} of ${brick.length} hits are brick red`);
    const holes = [-1.403, 1.403].map(x => [x - .87, x + .87]);
    const found = tJunctions(root, (x, y) => y > 3.47 && !holes.some(([l, r]) => x > l && x < r && y > 3.8 && y < 6.08));
    assert.equal(found.length, 0, `T-junctions in the brick at ${found.slice(0, 4).map(v => v.map(n => n.toFixed(2)))}`);
    const tiles = facadeHits(root, [[-2.8, -2.5], [2.5, 2.8]], [[.3, 2.3]]).concat(
      facadeHits(root, [[-2.8, -2.36], [2.36, 2.8]], [[2.62, 3.38]]));
    assert.ok(tiles.length > 300, `${tiles.length} tile hits`);
    assert.ok(tiles.every(hit => Math.abs(hit.z - FACADE_Z) < .002), 'tiles float off the wall plane');
    const light = tiles.filter(hit => luminance(hit.colour) > .35).length;
    assert.ok(light / tiles.length > .75, `${light} of ${tiles.length} tile hits are light`);
    assert.ok(new Set(tiles.map(hit => colourKey(hit.colour))).size >= 2, 'tile grid has no grout or shade');
  });

  test(`greengrocer${suffix}: a large warm-lit 八百屋 board, dark lettering filling it`, () => {
    const root = scene.getObjectByName('shop_detail_greengrocer' + suffix);
    const sign = signExtent(root, { x0: -2.1, x1: 2.1, y0: 2.9, y1: 4.5, board: 'd9a868', ink: '2b1c12', depth: [2.58, 2.72] });
    assert.ok(sign.board >= .9 && sign.board <= 1.1, `board is ${sign.board.toFixed(2)} m tall`);
    assert.ok(sign.ink >= .6 && sign.ink / sign.board >= .7, `ink ${sign.ink.toFixed(2)} m of board ${sign.board.toFixed(2)} m`);
    assert.ok(sign.litShare >= .5, `board face lit share ${sign.litShare.toFixed(2)}`);
  });

  test(`greengrocer${suffix}: hanging bulbs under the awning over each produce stand`, () => {
    const root = scene.getObjectByName('shop_detail_greengrocer' + suffix);
    let bulbs = 0;
    for (const stand of [-1.998, 1.998]) {
      const lit = glowVertices(root, [stand - 1.1, 2.15, 2.55], [stand + 1.1, 2.45, 3.0]);
      const xs = [...new Set(lit.map(v => Math.round(v.x * 10)))].sort((p, q) => p - q);
      const clusters = xs.filter((x, i) => i === 0 || x - xs[i - 1] > 2).length;
      assert.ok(clusters >= 1, `no bulb over the stand at x ${stand}`);
      bulbs += clusters;
    }
    assert.ok(bulbs >= (medium ? 2 : 4), `${bulbs} hanging bulbs`);
  });

  test(`greengrocer${suffix}: flush dark timber boards and a wooden lattice before the upper window`, () => {
    const root = scene.getObjectByName('shop_detail_greengrocer' + suffix);
    const boards = facadeHits(root, [[-3.44, -2.66], [2.66, 3.44]], [[4.55, 5.65]]);
    assert.ok(boards.length > 800, `${boards.length} board hits`);
    assert.ok(boards.every(hit => Math.abs(hit.z - FACADE_Z) < .002), 'boards float off the wall plane');
    assert.ok(boards.every(hit => luminance(hit.colour) < .08), 'timber is not dark');
    const row = boards.filter(hit => Math.abs(hit.y - 5.07) < .011 && hit.x < 0).sort((p, q) => p.x - q.x);
    const changes = row.filter((hit, i) => i && colourKey(hit.colour) !== colourKey(row[i - 1].colour)).length;
    assert.ok(changes >= (medium ? 2 : 4), `${changes} board shade changes across the left bay`);
    let slats = 0, inSlat = false;
    for (let x = -2.3; x <= 2.3; x += .01) {
      const hit = frontHit(root, x, 4.75);
      const slat = !!hit && hit.point.z > 2.8 && hit.point.z < 2.95 && near(hit.colour, linear('3e2b1f'));
      if (slat && !inSlat) slats++;
      inSlat = slat;
    }
    assert.ok(slats >= (medium ? 8 : 15), `${slats} lattice slats`);
  });

  test(`greengrocer${suffix}: downpipes at both front corners${medium ? '' : ' and an AC unit on the side wall'}`, () => {
    const root = scene.getObjectByName('shop_detail_greengrocer' + suffix);
    for (const x of [-3.58, 3.58]) {
      const hit = frontHit(root, x, 1.5);
      assert.ok(hit && near(hit.colour, linear('4a535b')) && hit.point.z > 2.4, `no downpipe at x ${x}: ${hit?.point.toArray()}`);
    }
    if (medium) return;
    const side = new Raycaster(new Vector3(6, 4.9, .8), new Vector3(-1, 0, 0)).intersectObject(root, true)[0];
    assert.ok(side && side.point.x > 3.8, `side wall flat at ${side?.point.toArray()}`);
  });
}
// --- bookshop, bakery reference pass ---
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
