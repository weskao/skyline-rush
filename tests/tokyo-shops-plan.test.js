import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Object3D, Triangle, Vector3 } from 'three';
import { parseGlb } from '../scripts/assets/check-glb.mjs';
import { tokyoLayout } from '../src/tokyo-clearance.ts';
import { clearsTokyoShortcuts, TOKYO_SIDE_STREETS } from '../src/tokyo-layout.ts';
import { createTokyoPlacer } from '../src/tokyo-placement.ts';
import { TOKYO_YATAI_BOXES, tokyoStreetLifePlan } from '../src/tokyo-yatai-plan.ts';
import { homeCorner, tokyoHomeGround } from '../src/tokyo-homes.ts';
import { createClashIndex, footprintBoxes, placedSlabs } from '../src/tokyo-clash.ts';
import { tokyoInfraSlabs, tokyoStreetInfraPlan } from '../src/tokyo-street-infra-plan.ts';
import { tokyoStreamedSlabs } from '../src/tokyo-yatai-streamed.ts';
import { RACE_TRACKS } from '../src/race-tracks.ts';
import { trackFrame } from '../src/track-paths.ts';
import {
  TOKYO_SHOP_ATTACHMENTS, TOKYO_SHOP_FRONT_REACH, TOKYO_SHOP_PIECES, TOKYO_SHOP_STREETS, tokyoShopAttachments, tokyoShopPlan,
} from '../src/tokyo-shops-plan.ts';

const layout = tokyoLayout();
const shops = tokyoShopPlan(layout);
const inStreet = at => TOKYO_SHOP_STREETS.some(([from, to]) => at >= from && at <= to);

test('every plain house on the two original shopping streets becomes a shop on its own plot', () => {
  const original = shops.filter(shop => inStreet(shop.at));
  const houses = layout.filter(item => /^house_(gable|hip)$/.test(item.piece) && !item.branch && Math.abs(item.lateral) < 30 && inStreet(item.at));
  assert.ok(houses.length >= 40, `only ${houses.length} plots`);
  assert.equal(original.length, houses.length);
  assert.deepEqual(new Set(original.map(shop => shop.replaces)), new Set(houses));
  for (const shop of original) {
    const { piece, replaces, ...placed } = shop;
    const { piece: _, ...plot } = replaces;
    assert.ok(TOKYO_SHOP_PIECES.includes(piece));
    // Same station, lateral, yaw, height, scale and tier flag: the plot's clearance proof carries over.
    assert.deepEqual(placed, plot);
  }
  // Houses elsewhere and the kit's own noren shops are left alone.
  assert.ok(layout.some(item => item.piece === 'house_gable' && !inStreet(item.at)));
});

test('the original rows cycle every shop type and neighbours on one side never match', () => {
  const original = shops.filter(shop => inStreet(shop.at));
  assert.deepEqual(new Set(original.map(shop => shop.piece)), new Set(TOKYO_SHOP_PIECES));
  for (const side of [-1, 1]) {
    const row = original.filter(shop => Math.sign(shop.lateral) === side).sort((a, b) => a.at - b.at);
    assert.ok(row.length >= 15, `side ${side}: ${row.length}`);
    row.forEach((shop, i) => i && assert.notEqual(shop.piece, row[i - 1].piece, `side ${side} at ${shop.at}`));
  }
  // The two sides start on different types, so a shop does not face its twin.
  const first = side => original.filter(shop => Math.sign(shop.lateral) === side).sort((a, b) => a.at - b.at)[0].piece;
  assert.notEqual(first(-1), first(1));
});

test('one Koban anchors the first side-street corner on Medium and High', () => {
  const policeBoxes = shops.filter(shop => shop.piece === 'shop_koban');
  assert.equal(policeBoxes.length, 1);
  const [koban] = policeBoxes;
  const [mouth] = TOKYO_SIDE_STREETS;
  const halfWidth = 4.3 * (koban.scale?.[0] ?? 1);
  assert.equal(Math.sign(koban.lateral), mouth.side);
  assert.ok(koban.at - halfWidth > mouth.to && koban.at - mouth.to <= 20);
  assert.equal(koban.highOnly, undefined);
});

test('shops leave the road, the pavement edge, the shortcuts and the side-street mouths clear', () => {
  for (const shop of shops) {
    assert.ok(clearsTokyoShortcuts({ ...shop, piece: shop.replaces.piece }), `shortcut at ${shop.at}`);
    // Front reach is measured on the GLB (tests/tokyo-shops-glb.test.js); 17.68 m is the pavement's road edge, the car reaches 11.05 m.
    assert.ok(Math.abs(shop.lateral) - TOKYO_SHOP_FRONT_REACH >= 17.68, `kerb at ${shop.at}: ${shop.lateral}`);
    const half = 4.3 * (shop.scale?.[0] ?? 1);
    for (const mouth of TOKYO_SIDE_STREETS) {
      if (Math.sign(shop.lateral) !== mouth.side) continue;
      assert.ok(shop.at + half <= mouth.from || shop.at - half >= mouth.to, `mouth ${mouth.from} blocked at ${shop.at}`);
    }
  }
});

test('the authored ramen and izakaya storefronts face the street from their actual plots at both LODs', async () => {
  const { scene } = await parseGlb(readFileSync(new URL('../public/models/tokyo-shops/tokyo-shops.glb', import.meta.url)));
  scene.updateMatrixWorld(true);
  const place = createTokyoPlacer(), body = new Object3D(), triangle = new Triangle();
  const midpoint = new Vector3(), normal = new Vector3(), frontage = new Vector3();
  for (const piece of ['shop_ramen', 'shop_izakaya']) {
    for (const name of [piece, piece + '_lod1']) {
      const asset = scene.getObjectByName(name);
      assert.ok(asset, name);
      frontage.set(0, 0, 0);
      asset.traverse(mesh => {
        if (mesh.material?.name !== 'Shop glow') return;
        const { index, attributes } = mesh.geometry;
        for (let i = 0; i < index.count; i += 3) {
          for (const [j, vertex] of [triangle.a, triangle.b, triangle.c].entries()) {
            vertex.fromBufferAttribute(attributes.position, index.getX(i + j)).applyMatrix4(mesh.matrixWorld);
          }
          triangle.getMidpoint(midpoint);
          if (Math.abs(midpoint.z) < 2) continue;
          frontage.addScaledVector(triangle.getNormal(normal), triangle.getArea());
        }
      });
      assert.ok(frontage.length() > 1, `${name} has a lit frontage`);
      for (const shop of shops.filter(shop => shop.piece === piece)) {
        place(body, shop);
        const { point } = trackFrame('tokyo', shop.at, true);
        const towardRoad = new Vector3(point.x, point.y, point.z).sub(body.position).normalize();
        const facing = normal.copy(frontage).normalize().applyQuaternion(body.quaternion).dot(towardRoad);
        assert.ok(facing > .99, `${name} at ${shop.at}, lateral ${shop.lateral}: ${facing.toFixed(3)}`);
      }
    }
  }
});

test('attachment points for the shared small species follow the placed shop', () => {
  const species = new Set(Object.values(TOKYO_SHOP_ATTACHMENTS).flat().map(point => point.species));
  for (const name of ['lantern', 'noren', 'menu_board', 'potted_plant', 'ac_unit', 'vending_machine']) assert.ok(species.has(name), name);
  for (const piece of TOKYO_SHOP_PIECES) assert.ok(TOKYO_SHOP_ATTACHMENTS[piece].length > 0, piece);
  const place = createTokyoPlacer(), body = new Object3D(), part = new Object3D(), local = new Vector3();
  let worst = 0, count = 0;
  for (const shop of shops.filter(shop => !shop.variant)) {
    place(body, shop);
    const points = TOKYO_SHOP_ATTACHMENTS[shop.piece], placed = tokyoShopAttachments(shop);
    assert.equal(placed.length, points.length);
    placed.forEach((item, i) => {
      place(part, item);
      local.set(points[i].x, points[i].y, points[i].z).applyMatrix4(body.matrix);
      worst = Math.max(worst, local.distanceTo(part.position));
      assert.equal(item.species, points[i].species);
      assert.equal(item.yaw, (shop.yaw ?? 0) + (points[i].yaw ?? 0));
      count++;
    });
  }
  assert.ok(count > 100);
  // Road-frame placement of a point a few metres off the plot centre: within a hand's width on the tightest curve.
  assert.ok(worst < .15, `worst ${worst.toFixed(3)} m`);
});

test('staggered storefront fittings sit in clear sockets across both shopping districts', () => {
  const expected = [
    ['shop_shutter', 579, 1, 'potted_plant', 'potted_plant', 1],
    ['shop_soba', 4686, 1, 'menu_board', 'menu_board', 1],
    ['arcade_canopy', 550, 1, 'lantern', 'paper_lantern', 2],
    ['arcade_canopy', 804, -1, 'lantern', 'paper_lantern_round', 2],
    ['shop_shutter', 835, -1, 'potted_plant', 'potted_plant_tall', 1],
    ['shop_soba', 5066, -1, 'noren', 'noren_curtain_short', 1],
    ['shop_soba', 5066, -1, 'menu_board', 'menu_board', 1],
  ];
  const plan = tokyoStreetLifePlan(shops);
  const index = createClashIndex();
  for (const placement of layout) index.add(placedSlabs(placement, footprintBoxes(placement.piece)), placement);
  for (const item of tokyoStreetInfraPlan()) index.add(tokyoInfraSlabs(item), item);
  for (const slabs of tokyoStreamedSlabs(RACE_TRACKS.tokyo.length)) index.add(slabs, 'street props');
  for (const [piece, at, side, species, node, count] of expected) {
    const shop = shops.find(item => item.piece === piece && item.at === at && Math.sign(item.lateral) === side);
    assert.ok(shop && !shop.highOnly, `${piece} is present on Medium and High`);
    const fittings = plan.filter(item => item.shop === shop && item.node === node);
    assert.equal(fittings.length, count, `${piece} streams its ${species}`);
    const sockets = tokyoShopAttachments(shop).filter(point => point.species === species);
    for (const item of fittings) {
      const socket = sockets.find(point => point.at === item.at && point.lateral === item.lateral);
      assert.ok(socket, `${piece} follows its authored socket`);
      const [x0, y0, z0, x1, , z1] = TOKYO_YATAI_BOXES[node][0];
      const offsets = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => Math.abs(homeCorner(item, x, z)[1]));
      assert.ok(Math.min(...offsets) > 17.68, `${piece} keeps the edge of the pavement clear`);
      assert.equal(item.height, y0 > 0 ? tokyoHomeGround(Math.max(...offsets)) - y0 : socket.height);
      const slabs = placedSlabs(item, TOKYO_YATAI_BOXES[node]);
      assert.equal(index.clash(slabs, owner => owner === shop.replaces), undefined, piece);
      index.add(slabs, item);
    }
  }
});

test('ramen shops use their own noren without a generic curtain in front of it', () => {
  const plan = tokyoStreetLifePlan(shops);
  assert.ok(plan.every(item => item.shop?.piece !== 'shop_ramen' || !item.node.startsWith('noren_curtain')));
});

test('each izakaya reuses its two lantern sockets and single noren socket with signed fittings', () => {
  const plan = tokyoStreetLifePlan(shops);
  for (const shop of shops.filter(shop => shop.piece === 'shop_izakaya')) {
    const sockets = tokyoShopAttachments(shop);
    const fittings = plan.filter(item => item.shop === shop);
    assert.equal(fittings.length, sockets.length);
    for (const socket of sockets) {
      const fitting = fittings.find(item => item.at === socket.at && item.lateral === socket.lateral);
      assert.equal(fitting?.node, socket.species === 'lantern' ? 'paper_lantern_izakaya' : 'noren_curtain_izakaya');
      assert.equal(fitting.height, socket.height);
      assert.equal(fitting.yaw, socket.yaw);
    }
  }
});
