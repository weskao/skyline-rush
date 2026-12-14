import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { SKIN_CATEGORIES } from '../src/garage-skin-catalog.ts';
import {
  GARAGE_SHOP_CATEGORIES, shopCategoryLabel, shopCategoryIcon,
} from '../src/garage-shop-categories.ts';
import { GARAGE_ICONS, garageIconPath } from '../src/garage-icon-map.ts';

const publicFile = path => new URL(`../public/${path}`, import.meta.url);

test('Trial Shop exposes the seven documented categories with runtime IDs, in catalog order', () => {
  assert.deepEqual(GARAGE_SHOP_CATEGORIES.map(category => category.id),
    ['all', ...SKIN_CATEGORIES, 'wheel-rims']);
  assert.equal(GARAGE_SHOP_CATEGORIES.length, 7);
  // Artwork filenames such as "thrusters.webp" are delivery names, not category IDs.
  for (const { id } of GARAGE_SHOP_CATEGORIES) assert.ok(!id.endsWith('s') || id === 'wheel-rims', id);
});

test('every shop category has an English and Traditional Chinese label', () => {
  const expected = {
    all: ['All', '全部'], thruster: ['Thrusters', '推進器'], airflow: ['Airflow', '氣流'],
    'nitro-trail': ['NITRO trails', '氮氣尾跡'], 'launch-flare': ['Launch flares', '起跑閃焰'],
    'drift-trail': ['Drift trails', '甩尾痕跡'], 'wheel-rims': ['Wheel rims', '輪框'],
  };
  for (const [id, [en, zh]] of Object.entries(expected)) {
    assert.equal(shopCategoryLabel(id, 'en'), en, id);
    assert.equal(shopCategoryLabel(id, 'zh-TW'), zh, id);
  }
});

test('thrusters and wheel rims use distinct semantic icons, and wheel rims never borrow a car or thruster icon', () => {
  const thruster = shopCategoryIcon('thruster');
  const rims = shopCategoryIcon('wheel-rims');
  assert.notDeepEqual(thruster, rims);
  assert.deepEqual(rims, GARAGE_ICONS['shop:wheel-rims']);
  assert.match(garageIconPath(rims), /motorsport-icons\/wheel@3x\.webp$/);
  assert.doesNotMatch(garageIconPath(thruster), /wheel/);
  assert.doesNotMatch(garageIconPath(rims), /\/car@3x/);
});

test('every Garage semantic icon resolves to an existing approved raster, never SVG or emoji', () => {
  for (const [id, icon] of Object.entries(GARAGE_ICONS)) {
    const path = garageIconPath(icon);
    assert.match(path, /^feature-assets\/(motorsport-icons|collectible-ui)\/[a-z0-9-]+@3x\.webp$/, id);
    assert.ok(existsSync(publicFile(path)), `${id} -> ${path}`);
  }
});

test('the tab navigation and in-shop shortcuts share one icon per destination', () => {
  assert.deepEqual(GARAGE_ICONS['shop:open-collection'], GARAGE_ICONS['nav:collection']);
  assert.deepEqual(GARAGE_ICONS['shop:all'], GARAGE_ICONS['nav:store']);
  for (const tab of ['cars', 'paints', 'effects', 'missions', 'store', 'collection']) {
    assert.equal(GARAGE_ICONS[`nav:${tab}`].set, 'motorsport', tab);
  }
});

test('the Trial Shop filter row renders the shared category model instead of a local table', () => {
  const store = readFileSync(new URL('../src/Wave3DemoStore.vue', import.meta.url), 'utf8');
  assert.match(store, /GARAGE_SHOP_CATEGORIES/);
  assert.doesNotMatch(store, /name="car"/, 'wheel rims must not use the car icon');
  assert.doesNotMatch(store, /const categoryLabel = /, 'labels come from garage-shop-categories.ts');
});

test('Collection and demo entry shortcuts to the shop or collection reuse the tab icons', () => {
  for (const file of ['Wave3DemoCollection.vue', 'Wave3DemoEntry.vue']) {
    const source = readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /<CollectibleIcon name="cart" \/>/, `${file}: shop shortcut uses the tab icon`);
    assert.doesNotMatch(source, /<CollectibleIcon name="collection" \/>/, `${file}: collection shortcut uses the tab icon`);
  }
});
