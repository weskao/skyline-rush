import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { GARAGE_STATE_ICON, GARAGE_STATE_TONE, garageStateLabel } from '../src/garage-state-pill.ts';
import { GARAGE_STATE_COLORS, GARAGE_BRAND, contrastRatio } from '../src/garage-design-tokens.ts';

const src = name => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
const STATES = ['preview-only', 'trial', 'demo-unlocked', 'locked', 'equipped'];

test('every demo item state maps to an existing collectible icon', () => {
  assert.deepEqual(Object.keys(GARAGE_STATE_ICON).sort(), [...STATES].sort());
  for (const [state, icon] of Object.entries(GARAGE_STATE_ICON)) {
    const file = new URL(`../public/feature-assets/collectible-ui/${icon}@3x.webp`, import.meta.url);
    assert.ok(existsSync(file), `${state} → ${icon}`);
  }
  assert.equal(GARAGE_STATE_ICON.trial, 'pending');
  assert.equal(GARAGE_STATE_ICON['demo-unlocked'], 'unlocked');
  assert.equal(GARAGE_STATE_ICON.equipped, 'check');
});

test('state labels keep the catalogue wording in both locales', () => {
  assert.equal(garageStateLabel('trial', 'en'), 'Trial');
  assert.equal(garageStateLabel('demo-unlocked', 'zh-TW'), '試玩取得');
  assert.equal(garageStateLabel('equipped', 'en'), 'Demo equipped');
  assert.equal(garageStateLabel('equipped', 'zh-TW'), '試玩已裝備');
  for (const state of STATES) assert.notEqual(garageStateLabel(state, 'zh-TW'), garageStateLabel(state, 'en'));
});

test('state tones are tokens that read on the Garage panel', () => {
  for (const state of STATES) {
    const tone = GARAGE_STATE_TONE[state];
    const colors = GARAGE_STATE_COLORS[tone];
    assert.ok(colors, `${state} has tone ${tone}`);
    assert.ok(contrastRatio(colors.ink, GARAGE_BRAND.panel) >= 4.5, `${tone} ink`);
    assert.ok(contrastRatio(colors.edge, GARAGE_BRAND.panel) >= 3, `${tone} edge`);
    const tokens = src('garage-design-tokens.css');
    assert.match(tokens, new RegExp(`--garage-state-${tone}-ink:\\s*${colors.ink};`));
    assert.match(tokens, new RegExp(`--garage-state-${tone}-edge:\\s*${colors.edge};`));
  }
  assert.equal(GARAGE_STATE_TONE.equipped, GARAGE_STATE_TONE['demo-unlocked']);
});

test('Trial Shop and Collection render the shared state pill instead of local pills', () => {
  const pill = src('GarageStatePill.vue');
  assert.match(pill, /<CollectibleIcon :name="icon"/);
  assert.match(pill, /:data-garage-state="state"/);
  assert.match(pill, /var\(--garage-state-/);
  assert.doesNotMatch(pill, /#[0-9a-f]{6}/i, 'pill colours come from tokens');
  for (const [file, legacy] of [['Wave3DemoStore.vue', 'demo-state'], ['Wave3DemoCollection.vue', 'collection-state']]) {
    const vue = src(file);
    assert.match(vue, /<GarageStatePill /, file);
    assert.doesNotMatch(vue, new RegExp(`<span class="${legacy}">`), file);
  }
  assert.match(src('Wave3DemoCollection.vue'), /<GarageStatePill [^>]*state="equipped"/);
  assert.doesNotMatch(src('wave3-demo-store.css'), /\.demo-state \{/);
  assert.doesNotMatch(src('Wave3DemoCollection.vue'), /\.collection-state, \.collection-equipped \{/);
});

test('selected-item detail panels show the same state pill as the cards', () => {
  assert.match(src('Wave3DemoStore.vue'), /<GarageStatePill :state="statusFor\(selected\.id\)"/);
  assert.match(src('Wave3DemoCollection.vue'), /<p><GarageStatePill :state="statusFor\(selected\.id\)"/);
});

test('a timed trial shows when it ends; the unlimited development trial shows no end', async () => {
  const { trialEndsLabel } = await import('../src/garage-state-pill.ts');
  const now = new Date(2026, 11, 13, 9, 0).getTime();
  const later = new Date(2026, 11, 13, 17, 45).getTime();
  const time = new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(later);
  assert.deepEqual(trialEndsLabel(later, 'en', now), { datetime: new Date(later).toISOString(), text: `Trial ends ${time}` });
  const zhTime = new Intl.DateTimeFormat('zh-TW', { hour: 'numeric', minute: '2-digit' }).format(later);
  assert.equal(trialEndsLabel(later, 'zh-TW', now)?.text, `試用至 ${zhTime}`);
  const nextWeek = new Date(2026, 11, 20, 8, 5).getTime();
  const dated = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(nextWeek);
  assert.equal(trialEndsLabel(nextWeek, 'en', now)?.text, `Trial ends ${dated}`);
  assert.equal(trialEndsLabel(undefined, 'en', now), null);
  assert.equal(trialEndsLabel(now - 1, 'en', now), null);
  assert.equal(trialEndsLabel(Number.MAX_SAFE_INTEGER, 'en', now), null);
});

test('Trial Collection shows the trial end time beside a trial item', () => {
  const vue = src('Wave3DemoCollection.vue');
  assert.match(vue, /<p v-if="trialEnds" class="collection-trial-ends"><time :datetime="trialEnds\.datetime">\{\{ trialEnds\.text \}\}<\/time><\/p>/);
  assert.match(vue, /trialEndsLabel\(props\.trialAccess\?\.\(id\)\?\.expiresAt, props\.locale\)/);
});
