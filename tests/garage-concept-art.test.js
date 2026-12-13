import assert from 'node:assert/strict';
import test from 'node:test';
import { imageHeader, verifyGarageConceptArt } from '../scripts/verify-garage-concept-art.mjs';

const report = verifyGarageConceptArt();

// Artwork correction batches 1–4 (TODO.md 18-04 to 18-08) kept the 67 baseline boards and the horizontal-hinge
// Effects supplement, and added 45 supplemental references: 113 entries, every one hashed and decoded below.
test('the Garage concept package has the 67 baseline images plus 46 supplements, horizontal-hinge references included', () => {
  assert.equal(report.entries, 113);
  assert.equal(report.baseline, 67);
  assert.equal(report.supplement, 46);
  assert.equal(report.supplementHinge, 'horizontal');
});

test('every concept WebP and PNG master exists, parses and matches its recorded hash and size', () => {
  assert.deepEqual(report.problems, []);
  assert.equal(report.webpVerified, 113);
  assert.equal(report.mastersVerified, 113);
});

test('every packaged WebP is linked from the visual preview and the manifest lists no stray files', () => {
  assert.deepEqual(report.unlinked, []);
  assert.deepEqual(report.unlisted, []);
});

test('the icon inventory reports no missing artwork and every reused icon path exists', () => {
  assert.equal(report.iconMissing, 0);
  assert.deepEqual(report.iconPathProblems, []);
});

test('image headers are parsed from bytes, not trusted from the manifest', () => {
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000030000000208060000', 'hex');
  assert.deepEqual(imageHeader(png), { format: 'PNG', width: 3, height: 2 });
  const vp8x = Buffer.alloc(30);
  vp8x.write('RIFF', 0); vp8x.write('WEBP', 8); vp8x.write('VP8X', 12);
  vp8x.writeUIntLE(1670, 24, 3); vp8x.writeUIntLE(940, 27, 3);
  assert.deepEqual(imageHeader(vp8x), { format: 'WebP', width: 1671, height: 941 });
  assert.equal(imageHeader(Buffer.from('not an image')), null);
});

test('the icon inventory records the runtime semantic icons for Trial Shop categories and shortcuts', async () => {
  const { readFileSync } = await import('node:fs');
  const { GARAGE_ICONS, garageIconPath } = await import('../src/garage-icon-map.ts');
  const { GARAGE_SHOP_CATEGORIES, shopCategoryIcon } = await import('../src/garage-shop-categories.ts');
  const inventory = JSON.parse(readFileSync(new URL(
    '../docs/designs/motorsport-ui-overhaul/concept-art/garage-brand-consistent-overhaul/icon-inventory.json', import.meta.url)));
  const row = (consumer, id) => inventory.items.find(item => item.consumer === `src/${consumer}` && item.semanticId === id)?.sourcePath;
  for (const { id } of GARAGE_SHOP_CATEGORIES)
    assert.equal(row('Wave3DemoStore.vue', id), `public/${garageIconPath(shopCategoryIcon(id))}`, id);
  assert.equal(row('Wave3DemoStore.vue', 'collection'), `public/${garageIconPath(GARAGE_ICONS['shop:open-collection'])}`);
  assert.equal(row('Wave3DemoEntry.vue', 'collection'), `public/${garageIconPath(GARAGE_ICONS['shop:open-collection'])}`);
  assert.equal(row('Wave3DemoEntry.vue', 'cart'), `public/${garageIconPath(GARAGE_ICONS['collection:open-store'])}`);
  assert.equal(row('Wave3DemoCollection.vue', 'store'), `public/${garageIconPath(GARAGE_ICONS['collection:open-store'])}`);
});
