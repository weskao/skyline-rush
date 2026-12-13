import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { WAVE3_DEMO_ITEMS } from '../src/wave3-demo-catalog.ts';
import { demoShortfall, secondaryWalletRows, storeEntryFor } from '../src/wave3-demo-store-view.ts';

const src = name => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

test('a linked store item opens on its own category so its card is visible', () => {
  for (const item of WAVE3_DEMO_ITEMS) assert.deepEqual(storeEntryFor(item.id), { id: item.id, category: item.category });
  assert.equal(storeEntryFor('not-a-skin'), null);
  assert.equal(storeEntryFor(undefined), null);
});

test('shortfall and secondary wallet rows read real demo balances', () => {
  const priced = WAVE3_DEMO_ITEMS.find(item => item.currency === 'points' && item.demoPrice !== null);
  const snapshot = { demoPoints: 3, demoEconomy: { coins: 40, diamonds: 2 } };
  assert.equal(demoShortfall(priced, snapshot), Math.max(0, priced.demoPrice - 3));
  assert.equal(demoShortfall(priced, { ...snapshot, demoPoints: priced.demoPrice + 5 }), 0);
  assert.equal(demoShortfall({ ...priced, currency: null, demoPrice: null }, snapshot), 0);
  assert.deepEqual(secondaryWalletRows(snapshot, 'zh-TW').map(({ currency, value, art }) => [currency, value, art]),
    [['coins', 40, 'wallet-coin'], ['diamonds', 2, 'wallet-diamond']]);
  assert.notEqual(secondaryWalletRows(snapshot, 'zh-TW')[0].label, secondaryWalletRows(snapshot, 'en')[0].label);
});

test('Trial Collection links a selected item back to its Trial Shop card', () => {
  const collection = src('src/Wave3DemoCollection.vue');
  assert.match(collection, /\(event: 'open-store', itemId\?: SkinId\): void;/);
  assert.match(collection, /<button v-if="statusFor\(selected\.id\) !== 'demo-unlocked'" type="button" data-collection-open-in-store\s+@click="emit\('open-store', selected\.id\)">/);
  assert.match(collection, /tr\('View in Trial Shop', '在試玩商城查看'\)/);
  const store = src('src/Wave3DemoStore.vue');
  assert.match(store, /initialItemId\?: SkinId;/);
  assert.match(store, /watch\(\(\) => props\.initialItemId,/);
  assert.match(store, /storeEntryFor\(id\)/);
  const entry = src('src/Wave3DemoEntry.vue');
  assert.match(entry, /:initial-item-id="storeItem"/);
  assert.match(entry, /@open-store="openStore"/);
  assert.match(src('tests/fixtures/wave3-demo-store.html'), /initialItemId: storeItem\.value/);
});

test('opening the shop for one item keeps the scroll on that card and clears the link on leaving', async () => {
  const { stripTypeScriptTypes } = await import('node:module');
  const raw = src('src/Wave3DemoEntry.vue');
  const from = raw.indexOf('function navigate('), to = raw.indexOf('defineExpose(');
  const page = { value: 'collection' }, collectionItem = { value: undefined }, storeItem = { value: undefined };
  const catalog = { scrollTop: 140 };
  const screen = { value: { closest: () => catalog, focus() {} } };
  const routes = [];
  const { navigate, openStore } = new Function('page', 'collectionItem', 'storeItem', 'emit', 'props', 'nextTick', 'screen', 'cue',
    stripTypeScriptTypes(raw.slice(from, to)) + '\nreturn { navigate, openStore };')
    (page, collectionItem, storeItem, (_, next) => routes.push(next), { embedded: true }, cb => cb(), screen, () => {});
  openStore('nitro-trail-cyan');
  assert.deepEqual([page.value, storeItem.value, catalog.scrollTop, routes], ['store', 'nitro-trail-cyan', 140, ['store']]);
  navigate('home');
  assert.equal(storeItem.value, undefined);
  openStore();
  assert.deepEqual([page.value, storeItem.value, catalog.scrollTop], ['store', undefined, 0]);
});
